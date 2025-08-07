import { ChatPromptTemplate } from '@langchain/core/prompts';

const mapTemplate = `
You are an expert content analyzer. Your task is to extract and summarize the key information from the following document.

Please analyze the content and provide:
1. Main topics and themes
2. Key insights and takeaways
3. Important facts, statistics, or examples
4. Core concepts or ideas presented

Format your summary in the bullet points format.

Summary should be brief and to the point.

Document Content: {context}

Provide a concise but comprehensive summary that captures the essential information from this document. Focus on the most valuable and actionable content.


`;

export const mapPrompt = ChatPromptTemplate.fromMessages([
  ['user', mapTemplate],
]);

const reduceTemplate = `
The following is a set of summaries:
{docs}
Take these and distill it into a final, consolidated summary
of the main themes.
`;

export const reducePrompt = ChatPromptTemplate.fromMessages([
  ['user', reduceTemplate],
]);
