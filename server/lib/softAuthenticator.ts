import crypto from 'node:crypto';
import { isoCBOR } from '@simplewebauthn/server/helpers';
import type {
  AuthenticationResponseJSON,
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
} from '@simplewebauthn/server';

/* A spec-conformant WebAuthn authenticator implemented in software (ES256,
   "none" attestation, user-verified). It produces the exact bytes a phone or
   security key would, so the server verifies it with the same code path.
   Used by tests and by the Sandbox Lab's virtual phones — never as a real
   customer credential (credentials it creates are labelled kind='virtual'). */

const b64u = (b: Buffer | Uint8Array) => Buffer.from(b).toString('base64url');

export interface SoftAuthenticatorState {
  origin: string;
  attachment: 'platform' | 'cross-platform';
  transports: string[];
  credentialId: string;
  privateKeyPem: string;
  counter: number;
  userHandle: string | null;
}

export class SoftAuthenticator {
  credentialId = crypto.randomBytes(16);
  private keys = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  private counter = 0;
  private userHandle: string | null = null;

  /** Serialises the authenticator (incl. private key) — store it encrypted. */
  exportState(): SoftAuthenticatorState {
    return {
      origin: this.origin,
      attachment: this.attachment,
      transports: this.transports,
      credentialId: b64u(this.credentialId),
      privateKeyPem: this.keys.privateKey.export({ type: 'pkcs8', format: 'pem' }) as string,
      counter: this.counter,
      userHandle: this.userHandle,
    };
  }

  static fromState(st: SoftAuthenticatorState) {
    const a = new SoftAuthenticator(st.origin, st.attachment, st.transports);
    const privateKey = crypto.createPrivateKey(st.privateKeyPem);
    a.keys = { privateKey, publicKey: crypto.createPublicKey(privateKey) };
    a.credentialId = Buffer.from(st.credentialId, 'base64url');
    a.counter = st.counter;
    a.userHandle = st.userHandle;
    return a;
  }

  constructor(
    readonly origin: string,
    readonly attachment: 'platform' | 'cross-platform' = 'platform',
    readonly transports: string[] = ['internal'],
  ) {}

  get id() {
    return b64u(this.credentialId);
  }

  private rpHash(rpId: string) {
    return crypto.createHash('sha256').update(rpId).digest();
  }

  private coseKey() {
    const jwk = this.keys.publicKey.export({ format: 'jwk' }) as { x: string; y: string };
    return Buffer.from(
      isoCBOR.encode(
        new Map<number, number | Uint8Array>([
          [1, 2], // kty: EC2
          [3, -7], // alg: ES256
          [-1, 1], // crv: P-256
          [-2, Buffer.from(jwk.x, 'base64url')],
          [-3, Buffer.from(jwk.y, 'base64url')],
        ]),
      ),
    );
  }

  private counterBytes() {
    const b = Buffer.alloc(4);
    b.writeUInt32BE(this.counter);
    return b;
  }

  register(options: PublicKeyCredentialCreationOptionsJSON): RegistrationResponseJSON {
    this.userHandle = options.user.id;
    const rpId = options.rp.id ?? new URL(this.origin).hostname;
    const idLen = Buffer.alloc(2);
    idLen.writeUInt16BE(this.credentialId.length);
    const authData = Buffer.concat([
      this.rpHash(rpId),
      Buffer.from([0x45]), // UP | UV | AT
      this.counterBytes(),
      Buffer.alloc(16), // AAGUID
      idLen,
      this.credentialId,
      this.coseKey(),
    ]);
    const attestationObject = isoCBOR.encode(
      new Map<string, unknown>([
        ['fmt', 'none'],
        ['attStmt', new Map()],
        ['authData', authData],
      ]) as never,
    );
    const clientDataJSON = Buffer.from(
      JSON.stringify({ type: 'webauthn.create', challenge: options.challenge, origin: this.origin, crossOrigin: false }),
    );
    return {
      id: this.id,
      rawId: this.id,
      type: 'public-key',
      authenticatorAttachment: this.attachment,
      clientExtensionResults: {},
      response: {
        clientDataJSON: b64u(clientDataJSON),
        attestationObject: b64u(attestationObject),
        transports: this.transports as never,
      },
    };
  }

  assert(options: PublicKeyCredentialRequestOptionsJSON, rpId?: string, origin = this.origin): AuthenticationResponseJSON {
    this.counter += 1;
    const authData = Buffer.concat([
      this.rpHash(rpId ?? options.rpId ?? new URL(this.origin).hostname),
      Buffer.from([0x05]), // UP | UV
      this.counterBytes(),
    ]);
    const clientDataJSON = Buffer.from(
      JSON.stringify({ type: 'webauthn.get', challenge: options.challenge, origin, crossOrigin: false }),
    );
    const signature = crypto.sign(
      'sha256',
      Buffer.concat([authData, crypto.createHash('sha256').update(clientDataJSON).digest()]),
      this.keys.privateKey,
    );
    return {
      id: this.id,
      rawId: this.id,
      type: 'public-key',
      authenticatorAttachment: this.attachment,
      clientExtensionResults: {},
      response: {
        clientDataJSON: b64u(clientDataJSON),
        authenticatorData: b64u(authData),
        signature: b64u(signature),
        userHandle: this.userHandle ?? undefined,
      },
    };
  }
}
