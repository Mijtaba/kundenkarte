import { createSign } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import { PKPass } from 'passkit-generator';
import { appleWalletConfiguration, googleWalletConfiguration } from './productionConfig';

export type WalletPassPayload = {
  serialNumber: string;
  membershipCode: string;
  storeId: string;
  storeName: string;
  brandColor: string;
  logoUrl?: string;
  balance: number;
  balanceGoal?: number;
  unit: 'stamp' | 'point';
};

const base64Url = (value: string | Buffer) => Buffer.from(value).toString('base64url');

const localized = (value: string) => ({
  defaultValue: {
    language: 'de-DE',
    value
  }
});

const walletImage = (uri: string, description: string) => ({
  sourceUri: {
    uri
  },
  contentDescription: localized(description)
});

const safeIdentifier = (value: string) => value.toLowerCase().replace(/[^a-z0-9._-]/g, '-').replace(/-+/g, '-');

const validHexColor = (value: string) => /^#[0-9a-f]{6}$/i.test(value);
const GOOGLE_WALLET_ISSUER_SCOPE = 'https://www.googleapis.com/auth/wallet_object.issuer';

const googleCardColor = (fallback: string) => {
  const configured = process.env.WALLET_GOOGLE_BACKGROUND_COLOR?.trim();
  return configured && validHexColor(configured) ? configured : fallback;
};

const walletAssetUrl = (appUrl: string, asset: 'logo' | 'hero', storeId: string, color: string) => {
  const url = new URL(`/api/wallet-assets/google/${asset}.png`, appUrl);
  url.searchParams.set('storeId', storeId);
  url.searchParams.set('color', color);
  return url.toString();
};

const storeLogoAssetUrl = (appUrl: string, storeId: string, color: string) => {
  const url = new URL(`/api/wallet-assets/stores/${encodeURIComponent(storeId)}/logo`, appUrl);
  url.searchParams.set('color', color);
  return url.toString();
};

const googleLogoUrl = (appUrl: string, payload: WalletPassPayload, color: string) => (
  payload.logoUrl && /^https:\/\//i.test(payload.logoUrl)
    ? payload.logoUrl
    : storeLogoAssetUrl(appUrl, payload.storeId, color)
);

const createGoogleObjectId = (
  issuerId: string,
  classSuffix: string,
  payload: WalletPassPayload
) => `${issuerId}.${safeIdentifier(`${payload.storeId}-${payload.serialNumber}-${classSuffix}`)}`;

const googleWalletObjectParts = (payload: WalletPassPayload) => {
  const config = googleWalletConfiguration();

  if (!config) throw new Error('Google Wallet is not configured for this environment.');

  const classId = `${config.issuerId}.${safeIdentifier(config.classSuffix)}`;
  const objectId = createGoogleObjectId(config.issuerId, config.classSuffix, payload);
  const unit = payload.unit === 'point' ? 'Punkte' : 'Stempel';
  const balanceText = payload.balanceGoal && payload.balanceGoal > 0
    ? `${payload.balance} / ${payload.balanceGoal} ${unit}`
    : `${payload.balance} ${unit}`;
  const cardColor = googleCardColor(payload.brandColor);
  const logoUrl = googleLogoUrl(config.appUrl, payload, cardColor);
  const heroUrl = walletAssetUrl(config.appUrl, 'hero', payload.storeId, cardColor);
  const passClass = {
    id: classId,
    issuerName: payload.storeName,
    logo: walletImage(logoUrl, `${payload.storeName} Logo`),
    heroImage: walletImage(heroUrl, `${payload.storeName} Treuekarte`),
    reviewStatus: 'UNDER_REVIEW'
  };
  const passObject = {
    id: objectId,
    classId,
    genericType: 'GENERIC_TYPE_UNSPECIFIED',
    state: 'ACTIVE',
    cardTitle: localized(payload.storeName),
    subheader: localized('Aktuelle Stempel'),
    header: localized(balanceText),
    logo: walletImage(logoUrl, `${payload.storeName} Logo`),
    heroImage: walletImage(heroUrl, `${payload.storeName} Treuekarte`),
    hexBackgroundColor: cardColor,
    textModulesData: [{
      header: 'AKTUELLE STEMPEL',
      body: balanceText,
      id: 'current-balance'
    }, {
      header: 'MITGLIEDSNUMMER',
      body: payload.membershipCode,
      id: 'membership-code'
    }],
    barcode: {
      type: 'QR_CODE',
      value: payload.membershipCode,
      alternateText: payload.membershipCode
    }
  };

  return {
    config,
    classId,
    objectId,
    passClass,
    passObject
  };
};

const googleAccessToken = async () => {
  const config = googleWalletConfiguration();

  if (!config) throw new Error('Google Wallet is not configured for this environment.');

  const iat = Math.floor(Date.now() / 1000);
  const assertionHeader = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const assertionBody = base64Url(JSON.stringify({
    iss: config.serviceAccountEmail,
    scope: GOOGLE_WALLET_ISSUER_SCOPE,
    aud: 'https://oauth2.googleapis.com/token',
    iat,
    exp: iat + 3600
  }));
  const signingInput = `${assertionHeader}.${assertionBody}`;
  const signer = createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded'
    },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${signingInput}.${signer.sign(config.privateKey).toString('base64url')}`
    })
  });
  const json = await response.json() as { access_token?: string; error?: string; error_description?: string };

  if (!response.ok || !json.access_token) {
    throw new Error(json.error_description || json.error || 'Google OAuth token request failed.');
  }

  return json.access_token;
};

const googleWalletApiRequest = async (
  path: string,
  method: 'POST' | 'PATCH',
  body: unknown,
  options: { acceptConflict?: boolean } = {}
) => {
  const token = await googleAccessToken();
  const response = await fetch(`https://walletobjects.googleapis.com/walletobjects/v1${path}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json'
    },
    body: JSON.stringify(body)
  });
  const json = await response.json().catch(() => ({})) as { error?: { message?: string }; message?: string };

  if (response.status === 409 && options.acceptConflict) return json;

  if (!response.ok) {
    throw new Error(json.error?.message || json.message || `Google Wallet request failed with HTTP ${response.status}.`);
  }

  return json;
};

const ensureGoogleWalletResources = async (
  classId: string,
  objectId: string,
  passClass: unknown,
  passObject: unknown
) => {
  await googleWalletApiRequest('/genericClass', 'POST', passClass, { acceptConflict: true });
  await googleWalletApiRequest(`/genericClass/${encodeURIComponent(classId)}`, 'PATCH', passClass);
  await googleWalletApiRequest('/genericObject', 'POST', passObject, { acceptConflict: true });
  await googleWalletApiRequest(`/genericObject/${encodeURIComponent(objectId)}`, 'PATCH', passObject);
};

const googleWalletOrigins = (appUrl: string) => {
  const url = new URL(appUrl);
  return Array.from(new Set([url.origin, url.hostname]));
};

const signGoogleSaveJwt = (
  config: NonNullable<ReturnType<typeof googleWalletConfiguration>>,
  jwtPayload: unknown
) => {
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const body = base64Url(JSON.stringify(jwtPayload));
  const signingInput = `${header}.${body}`;
  const signer = createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();
  return `${signingInput}.${signer.sign(config.privateKey).toString('base64url')}`;
};

const hexToRgb = (value: string) => {
  const hex = value.replace('#', '');

  if (!/^[0-9a-f]{6}$/i.test(hex)) return 'rgb(44, 51, 43)';

  const red = Number.parseInt(hex.slice(0, 2), 16);
  const green = Number.parseInt(hex.slice(2, 4), 16);
  const blue = Number.parseInt(hex.slice(4, 6), 16);
  return `rgb(${red}, ${green}, ${blue})`;
};

const hexToRgba = (value: string) => {
  const hex = value.replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(hex)) return [44, 51, 43, 255] as const;

  return [
    Number.parseInt(hex.slice(0, 2), 16),
    Number.parseInt(hex.slice(2, 4), 16),
    Number.parseInt(hex.slice(4, 6), 16),
    255
  ] as const;
};

const crc32 = (buffer: Buffer) => {
  let crc = 0xffffffff;

  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }

  return (crc ^ 0xffffffff) >>> 0;
};

const pngChunk = (type: string, data: Buffer) => {
  const typeBuffer = Buffer.from(type, 'ascii');
  const chunk = Buffer.alloc(12 + data.length);
  chunk.writeUInt32BE(data.length, 0);
  typeBuffer.copy(chunk, 4);
  data.copy(chunk, 8);
  chunk.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 8 + data.length);
  return chunk;
};

const solidPng = (width: number, height: number, color: readonly number[]) => {
  const rowSize = 1 + width * 4;
  const pixels = Buffer.alloc(rowSize * height);

  for (let row = 0; row < height; row += 1) {
    const rowOffset = row * rowSize;
    pixels[rowOffset] = 0;
    for (let column = 0; column < width; column += 1) {
      const pixelOffset = rowOffset + 1 + column * 4;
      pixels[pixelOffset] = color[0];
      pixels[pixelOffset + 1] = color[1];
      pixels[pixelOffset + 2] = color[2];
      pixels[pixelOffset + 3] = color[3];
    }
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(pixels)),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
};

export const createGoogleWalletSaveUrl = async (
  payload: WalletPassPayload,
  options: { skipProvisioning?: boolean } = {}
) => {
  const { config, classId, objectId, passClass, passObject } = googleWalletObjectParts(payload);

  if (!options.skipProvisioning) {
    await ensureGoogleWalletResources(classId, objectId, passClass, passObject);
  }

  const token = signGoogleSaveJwt(config, {
    iss: config.serviceAccountEmail,
    aud: 'google',
    typ: 'savetowallet',
    iat: Math.floor(Date.now() / 1000),
    origins: googleWalletOrigins(config.appUrl),
    payload: {
      genericObjects: [{
        id: objectId,
        classId,
        state: 'ACTIVE'
      }]
    }
  });

  return {
    installUrl: `https://pay.google.com/gp/v/save/${token}`,
    objectId
  };
};

export const updateGoogleWalletPass = async (payload: WalletPassPayload, objectId?: string) => {
  const { objectId: generatedObjectId, passObject } = googleWalletObjectParts(payload);
  const targetObjectId = objectId || generatedObjectId;
  const token = await googleAccessToken();
  const response = await fetch(`https://walletobjects.googleapis.com/walletobjects/v1/genericObject/${encodeURIComponent(targetObjectId)}`, {
    method: 'PATCH',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json'
    },
    body: JSON.stringify({
      ...passObject,
      id: targetObjectId
    })
  });
  const json = await response.json().catch(() => ({})) as { error?: { message?: string }; message?: string };

  if (!response.ok) {
    throw new Error(json.error?.message || json.message || `Google Wallet update failed with HTTP ${response.status}.`);
  }

  return { objectId: targetObjectId };
};

export const createAppleWalletPass = (payload: WalletPassPayload) => {
  const config = appleWalletConfiguration();

  if (!config) throw new Error('Apple Wallet is not configured for this environment.');

  const color = hexToRgba(payload.brandColor);
  const unit = payload.unit === 'point' ? 'Punkte' : 'Stempel';
  const pass = new PKPass({
    'icon.png': solidPng(29, 29, color),
    'icon@2x.png': solidPng(58, 58, color),
    'pass.json': Buffer.from(JSON.stringify({
      formatVersion: 1,
      passTypeIdentifier: config.passTypeIdentifier,
      teamIdentifier: config.teamIdentifier,
      organizationName: payload.storeName,
      description: `${payload.storeName} TreuePass`,
      logoText: 'TreuePass',
      serialNumber: payload.serialNumber,
      backgroundColor: hexToRgb(payload.brandColor),
      foregroundColor: 'rgb(255, 255, 255)',
      labelColor: 'rgb(238, 242, 238)',
      generic: {
        primaryFields: [{
          key: 'balance',
          label: 'GUTHABEN',
          value: `${payload.balance} ${unit}`
        }],
        secondaryFields: [{
          key: 'store',
          label: 'PARTNER',
          value: payload.storeName
        }],
        auxiliaryFields: [{
          key: 'member',
          label: 'MITGLIED',
          value: payload.membershipCode
        }]
      }
    })),
  }, {
    signerCert: config.signerCert,
    signerKey: config.signerKey,
    signerKeyPassphrase: config.signerKeyPassphrase,
    wwdr: config.wwdr
  });

  pass.setBarcodes(payload.membershipCode);
  return pass.getAsBuffer();
};
