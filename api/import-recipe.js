import { fetchRecipePage, parseRecipe, publicWebUrl } from '../server/recipeImport.js';

export const config = { maxDuration: 10 };

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Use POST to import a recipe.' });
  }

  const source = req.body?.url;
  if (typeof source !== 'string' || source.length > 2048) {
    return res.status(400).json({ error: 'Enter a public recipe webpage URL.' });
  }

  try {
    const sourceUrl = publicWebUrl(source).href;
    const { html, url } = await fetchRecipePage(sourceUrl);
    return res.status(200).json(parseRecipe(html, url, sourceUrl));
  } catch (error) {
    const message = error.message === 'This page does not include recipe data the app can import.'
      ? error.message
      : 'Could not import this page. Check the URL or enter the recipe manually.';
    return res.status(422).json({ error: message });
  }
}
