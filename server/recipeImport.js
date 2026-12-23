import { Buffer } from 'node:buffer';
import { Resolver } from 'node:dns/promises';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { BlockList, isIP } from 'node:net';

const blocked = new BlockList();
for (const [prefix, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10],
  ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24],
  ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24],
  ['203.0.113.0', 24], ['224.0.0.0', 3],
]) blocked.addSubnet(prefix, bits);

export function publicWebUrl(value, base) {
  const url = new URL(value, base);
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password ||
      url.port || !url.hostname.includes('.') || isIP(url.hostname) ||
      /\.(?:localhost|local|internal|test|invalid|example|home\.arpa)\.?$/i.test(url.hostname)) {
    throw new Error('Use a public recipe webpage URL.');
  }
  return url;
}

function download(url, address, signal) {
  return new Promise((resolve, reject) => {
    const request = url.protocol === 'https:' ? httpsRequest : httpRequest;
    const outgoing = request(url, {
      signal,
      family: 4,
      lookup: (_host, options, callback) => {
        if (options.all) callback(null, [{ address, family: 4 }]);
        else callback(null, address, 4);
      },
      headers: { Accept: 'text/html, application/xhtml+xml', 'User-Agent': 'GroceryRecipeImport/1.0' },
    }, (response) => {
      response.on('error', reject);
      if ([301, 302, 303, 307, 308].includes(response.statusCode) && response.headers.location) {
        response.destroy();
        resolve({ redirect: response.headers.location });
        return;
      }
      if (response.statusCode !== 200 || !/^(?:text\/html|application\/xhtml\+xml)\b/i.test(response.headers['content-type'] ?? '')) {
        response.destroy();
        reject(new Error('Could not read the recipe webpage.'));
        return;
      }
      let bytes = 0;
      const chunks = [];
      response.on('data', (chunk) => {
        bytes += chunk.length;
        if (bytes > 2_000_000) {
          response.destroy(new Error('Recipe webpage is too large.'));
          return;
        }
        chunks.push(chunk);
      });
      response.on('end', () => resolve({ html: Buffer.concat(chunks).toString('utf8') }));
    });
    outgoing.on('error', reject);
    outgoing.end();
  });
}

export async function fetchRecipePage(source) {
  const signal = AbortSignal.timeout(7000);
  const resolver = new Resolver({ timeout: 1500, tries: 1 });
  signal.addEventListener('abort', () => resolver.cancel(), { once: true });
  let url = publicWebUrl(source);
  for (let redirects = 0; redirects <= 4; redirects += 1) {
    signal.throwIfAborted();
    const addresses = await resolver.resolve4(url.hostname);
    if (!addresses.length || addresses.some((address) => blocked.check(address))) {
      throw new Error('Use a public recipe webpage URL.');
    }
    const result = await download(url, addresses[0], signal);
    if (result.html !== undefined) return { html: result.html, url };
    url = publicWebUrl(result.redirect, url);
  }
  throw new Error('Too many redirects.');
}

const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', deg: '°',
  frac12: '½', frac14: '¼', frac34: '¾', ndash: '–', mdash: '—', rsquo: '’' };

function plainText(value) {
  return typeof value === 'string' ? value.replace(/<[^>]*>/g, ' ')
    .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (original, entity) => {
      if (!entity.startsWith('#')) return entities[entity.toLowerCase()] ?? original;
      const code = /^#x/i.test(entity) ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : original;
    }).replace(/\s+/g, ' ').trim() : '';
}

function findRecipe(node) {
  if (Array.isArray(node)) {
    for (const entry of node) {
      const match = findRecipe(entry);
      if (match) return match;
    }
  } else if (node && typeof node === 'object') {
    if ([node['@type']].flat().some((type) => typeof type === 'string' && /(?:^|\/)Recipe$/i.test(type)) &&
        plainText(node.name) && Array.isArray(node.recipeIngredient) && node.recipeIngredient.some(plainText)) return node;
    return findRecipe(node['@graph']) ?? findRecipe(node.mainEntity);
  }
  return undefined;
}

function instructionSteps(value) {
  if (Array.isArray(value)) return value.flatMap(instructionSteps);
  if (value && typeof value === 'object') return instructionSteps(value.itemListElement ?? value.text ?? value.item ?? value.name);
  return typeof value === 'string'
    ? value.split(/\r?\n|<\/?(?:li|p|br)\b[^>]*>/i).map(plainText).filter(Boolean)
    : [];
}

function shorten(step) {
  const text = step.replace(/^\s*(?:step\s+)?\d+[.):]\s*/i, '')
    .replace(/^(?:now|next|then|finally),\s*/i, '')
    .replace(/\bin order to\b/gi, 'to')
    .replace(/\b(?:at this point|as you can see),?\s*/gi, '');
  if (text.length <= 280) return text;
  const sentences = text.split(/(?<=[.!?])\s+(?=[A-Z])/u);
  const condensed = sentences.filter((sentence, index) => index === 0 ||
    /\b(?:add|bake|beat|boil|cook|cool|cover|drain|fold|fry|heat|mix|pour|reduce|rest|roast|serve|simmer|stir|whisk)\b|\d/i.test(sentence));
  return condensed.join(' ');
}

export function parseRecipe(html, pageUrl, sourceUrl) {
  for (const [, attributes, data] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    if (!/\stype\s*=\s*(?:"application\/ld\+json"|'application\/ld\+json'|application\/ld\+json)(?=\s|$)/i.test(attributes)) continue;
    let node;
    try {
      node = findRecipe(JSON.parse(data.trim()));
    } catch {
      continue;
    }
    if (!node) continue;
    const imageCandidates = [node.image].flat();
    let imageUrl = '';
    for (const image of imageCandidates) {
      const path = typeof image === 'string' ? image : image?.url ?? image?.contentUrl;
      if (!path) continue;
      try {
        const url = publicWebUrl(path, pageUrl);
        if (url.protocol === 'https:' && url.href.length <= 2048) {
          imageUrl = url.href;
          break;
        }
      } catch {
        continue;
      }
    }
    return {
      name: plainText(node.name).slice(0, 250),
      ingredients: node.recipeIngredient.map(plainText).filter(Boolean).slice(0, 100).map((line) => line.slice(0, 400)),
      instructions: instructionSteps(node.recipeInstructions).slice(0, 40)
        .map((step, index) => `${index + 1}. ${shorten(step)}`).join('\n\n').slice(0, 20000),
      imageUrl,
      sourceUrl,
    };
  }
  throw new Error('This page does not include recipe data the app can import.');
}
