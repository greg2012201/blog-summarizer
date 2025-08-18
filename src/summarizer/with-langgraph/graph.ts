import {
  collapseDocs,
  splitListOfDocs,
} from 'langchain/chains/combine_documents/reduce';
import { Document } from '@langchain/core/documents';
import { StateGraph, Annotation, Send } from '@langchain/langgraph';
import { ChatOpenAI } from '@langchain/openai';
import { mapPrompt, reducePrompt } from './prompts';
import { TokenTextSplitter } from '@langchain/textsplitters';

const MAX_TOKEN = 1000;

type SummaryState = {
  content: string;
};
const textSplitter = new TokenTextSplitter({
  chunkSize: MAX_TOKEN,
  chunkOverlap: 0,
});
const llm = new ChatOpenAI({
  model: 'gpt-4o-mini',
  temperature: 0,
  apiKey: process.env.OPENAI_API_KEY,
  maxConcurrency: 3,
});

const OverallState = Annotation.Root({
  contents: Annotation<string[]>({
    reducer: (state, update) => state.concat(update),
  }),
  summaries: Annotation<string[]>({
    reducer: (state, update) => state.concat(update),
  }),
  collapsedSummaries: Annotation<Document[]>,
  finalSummary: Annotation<string>,
});
async function lengthFunction(documents: Document[]) {
  const tokenCounts = await Promise.all(
    documents.map(async (doc) => {
      return llm.getNumTokens(doc.pageContent);
    }),
  );
  return tokenCounts.reduce((sum, count) => sum + count, 0);
}

const generateSummary = async (
  state: SummaryState,
): Promise<{ summaries: string[] }> => {
  const prompt = await mapPrompt.invoke({
    context: state.content,
  });

  const response = await llm.invoke(prompt);
  return { summaries: [String(response.content)] };
};

const mapSummaries = (state: typeof OverallState.State) => {
  return state.contents.map(
    (content) => new Send('generateSummary', { content }),
  );
};

const collectSummaries = async (state: typeof OverallState.State) => {
  return {
    collapsedSummaries: state.summaries.map(
      (summary) => new Document({ pageContent: summary }),
    ),
  };
};

async function reduceSummaries(input: Document[]) {
  const prompt = await reducePrompt.invoke({ docs: input });
  const response = await llm.invoke(prompt);
  return String(response.content);
}

const collapseSummaries = async (state: typeof OverallState.State) => {
  const docLists = splitListOfDocs(
    state.collapsedSummaries,
    lengthFunction,
    MAX_TOKEN,
  );
  const results = [];
  for (const docList of docLists) {
    results.push(await collapseDocs(docList, reduceSummaries));
  }

  return { collapsedSummaries: results };
};

async function shouldCollapse(state: typeof OverallState.State) {
  let numTokens = await lengthFunction(state.collapsedSummaries);
  if (numTokens > MAX_TOKEN) {
    return 'collapseSummaries';
  } else {
    return 'generateFinalSummary';
  }
}

const generateFinalSummary = async (state: typeof OverallState.State) => {
  const response = await reduceSummaries(state.collapsedSummaries);
  return { finalSummary: response };
};
const preProcess = async (state: typeof OverallState.State) => {
  const docs = state.contents.map(
    (content) => new Document({ pageContent: content }),
  );
  const splitDocs = await textSplitter.splitDocuments(docs);
  return { contents: splitDocs.map((doc) => ({ content: doc.pageContent })) };
};
const graphBuilder = new StateGraph(OverallState)
  .addNode('generateSummary', generateSummary)
  .addNode('collectSummaries', collectSummaries)
  .addNode('collapseSummaries', collapseSummaries)
  .addNode('generateFinalSummary', generateFinalSummary)
  .addNode('preProcess', preProcess)
  .addEdge('__start__', 'preProcess')
  .addConditionalEdges('preProcess', mapSummaries, ['generateSummary'])
  .addEdge('generateSummary', 'collectSummaries')
  .addConditionalEdges('collectSummaries', shouldCollapse, [
    'collapseSummaries',
    'generateFinalSummary',
  ])
  .addConditionalEdges('collapseSummaries', shouldCollapse, [
    'collapseSummaries',
    'generateFinalSummary',
  ])
  .addEdge('generateFinalSummary', '__end__');

const graph = graphBuilder.compile();

export default graph;
