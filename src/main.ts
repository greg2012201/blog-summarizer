import { runSitemapBasedScraper } from './scraper/main';
import graph from './summarizer/with-langgraph/graph';

async function main() {
  const scappingResults = await runSitemapBasedScraper([
    'https://www.aboutjs.dev',
  ]);

  const filteredScrappedResults = scappingResults.filter((result) => {
    if (result.error) {
      console.error(`❌ ${result.url}: ${result.error}`);
    }
    return result.success;
  });

  const summarized = await graph.invoke({
    contents: filteredScrappedResults.flatMap((result) =>
      result.posts.map((post) => post.content),
    ),
  });
  console.log('summarized', summarized.finalSummary);
}

void main();
