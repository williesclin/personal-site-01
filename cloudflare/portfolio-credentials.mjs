const encoder = new TextEncoder();
const responseScope = 'quantpathlabs:portfolio-openai:v1:';
const secretPattern = /^[0-9a-f]{64}$/;
const apiKeyPattern = /^sk-[A-Za-z0-9_-]{20,300}$/;
const toBase64 = bytes => btoa(String.fromCharCode(...bytes));
const fromBase64 = value => Uint8Array.from(atob(value), char => char.charCodeAt(0));

export const portfolioKeyEncryptionReady = secret => typeof secret === 'string' && secretPattern.test(secret);
export const validPortfolioApiKey = key => typeof key === 'string' && apiKeyPattern.test(key);

async function encryptionKey(secret) {
 if (!portfolioKeyEncryptionReady(secret)) throw Error('Portfolio credential encryption unavailable');
 const bytes = Uint8Array.from(secret.match(/../g), value => Number.parseInt(value, 16));
 return crypto.subtle.importKey('raw', bytes, {name: 'AES-GCM'}, false, ['encrypt', 'decrypt']);
}

export async function sealPortfolioApiKey(secret, userId, key) {
 if (!validPortfolioApiKey(key)) throw Error('Invalid API key format');
 const iv = crypto.getRandomValues(new Uint8Array(12));
 const ciphertext = await crypto.subtle.encrypt({name: 'AES-GCM', iv, additionalData: encoder.encode(responseScope + userId)}, await encryptionKey(secret), encoder.encode(key));
 return `v1:${toBase64(iv)}:${toBase64(new Uint8Array(ciphertext))}`;
}

export async function openPortfolioApiKey(secret, userId, envelope) {
 const [version, nonce, sealed] = typeof envelope === 'string' ? envelope.split(':') : [];
 if (version !== 'v1' || !nonce || !sealed || envelope.length > 512) throw Error('Invalid credential envelope');
 const plaintext = await crypto.subtle.decrypt({name: 'AES-GCM', iv: fromBase64(nonce), additionalData: encoder.encode(responseScope + userId)}, await encryptionKey(secret), fromBase64(sealed));
 const key = new TextDecoder().decode(plaintext);
 if (!validPortfolioApiKey(key)) throw Error('Invalid API key');
 return key;
}
