import { runSitemapBasedScraper } from './scraper/main';
import graph from './summarizer/with-langgraph/graph';

async function main() {
  const scrapingResults = await runSitemapBasedScraper([
    'https://www.aboutjs.dev',
  ]);

  const filteredScrapedResults = scrapingResults.filter((result) => {
    if (result.error) {
      console.error(`❌ ${result.url}: ${result.error}`);
    }
    return result.success;
  });

  const summarized = await graph.invoke({
    contents: filteredScrapedResults.flatMap((result) =>
      result.posts.map((post) => post.content),
    ),
  });
  console.log('summarized', summarized.finalSummary);
}

void main();
