"use strict";
// Synthetic test data only. Never put real vault data in this repository.

function individualVault() {
  return {
    encrypted: false,
    folders: [
      { id: "f0000000-0000-4000-8000-000000000001", name: "Work" },
      { id: "f0000000-0000-4000-8000-000000000002", name: "Work/Servers" },
      { id: "f0000000-0000-4000-8000-000000000003", name: "Personal" },
    ],
    items: [
      {
        passwordHistory: [{ lastUsedDate: "2024-01-01T00:00:00.000Z", password: "old-pass" }],
        revisionDate: "2025-01-01T10:00:00.000Z",
        creationDate: "2024-01-01T10:00:00.000Z",
        deletedDate: null,
        archivedDate: null,
        id: "a0000000-0000-4000-8000-000000000001",
        organizationId: null,
        folderId: "f0000000-0000-4000-8000-000000000001",
        type: 1,
        reprompt: 0,
        name: "Example login ążźćęłńóś 🔑",
        notes: "Line 1\nLine 2",
        favorite: true,
        fields: [
          { name: "PIN", value: "1234", type: 1, linkedId: null },
          { name: "Flag", value: "true", type: 2, linkedId: null },
          { name: null, value: null, type: 3, linkedId: 100 },
        ],
        login: {
          fido2Credentials: [{
            credentialId: "cred-1", keyType: "public-key", keyAlgorithm: "ECDSA", keyCurve: "P-256",
            keyValue: "MIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQg", rpId: "example.com",
            userHandle: "dXNlcg==", userName: "alice", counter: "0", rpName: "Example",
            userDisplayName: "Alice", discoverable: "true", creationDate: "2024-05-01T00:00:00.000Z",
          }],
          uris: [{ match: null, uri: "https://example.com/login" }, { match: 3, uri: "^https://.*\\.example\\.org$" }],
          username: "alice@example.com",
          password: "correct horse battery staple",
          totp: "otpauth://totp/Example:alice?secret=JBSWY3DPEHPK3PXP",
        },
        collectionIds: null,
        someFutureField: { nested: [1, 2, 3] },
      },
      {
        passwordHistory: null, revisionDate: "2025-01-01T10:00:00.000Z", creationDate: "2025-01-01T10:00:00.000Z",
        deletedDate: null, id: "a0000000-0000-4000-8000-000000000002", organizationId: null, folderId: null,
        type: 2, reprompt: 1, name: "Secret note", notes: "top secret", favorite: false,
        secureNote: { type: 0 }, collectionIds: null,
      },
      {
        passwordHistory: null, revisionDate: "2025-01-01T10:00:00.000Z", creationDate: "2025-01-01T10:00:00.000Z",
        deletedDate: null, id: "a0000000-0000-4000-8000-000000000003", organizationId: null,
        folderId: "f0000000-0000-4000-8000-000000000003", type: 3, reprompt: 0, name: "Test card",
        notes: null, favorite: false,
        card: { cardholderName: "Jan Kowalski", brand: "Visa", number: "4111111111111111", expMonth: "1", expYear: "2030", code: "123" },
        collectionIds: null,
      },
      {
        passwordHistory: null, revisionDate: "2025-01-01T10:00:00.000Z", creationDate: "2025-01-01T10:00:00.000Z",
        deletedDate: null, id: "a0000000-0000-4000-8000-000000000004", organizationId: null,
        folderId: "f0000000-0000-4000-8000-000000000002", type: 5, reprompt: 0, name: "Server key",
        notes: null, favorite: false,
        sshKey: { privateKey: "-----BEGIN OPENSSH PRIVATE KEY-----\nAAAA\n-----END OPENSSH PRIVATE KEY-----", publicKey: "ssh-ed25519 AAAA test", keyFingerprint: "SHA256:abc" },
        collectionIds: null,
      },
      {
        passwordHistory: null, revisionDate: "2025-01-01T10:00:00.000Z", creationDate: "2025-01-01T10:00:00.000Z",
        deletedDate: null, id: "a0000000-0000-4000-8000-000000000005", organizationId: null, folderId: null,
        type: 4, reprompt: 0, name: "Identity", notes: null, favorite: false,
        identity: { title: "Mr", firstName: "Jan", middleName: null, lastName: "Kowalski", address1: "ul. Testowa 1",
          address2: null, address3: null, city: "Warszawa", state: null, postalCode: "00-001", country: "PL",
          company: null, email: "jan@example.com", phone: null, ssn: null, username: null, passportNumber: null, licenseNumber: null },
        collectionIds: null,
      },
    ],
  };
}

function orgVault() {
  const org = "00000000-0000-4000-8000-0000000000aa";
  return {
    encrypted: false,
    collections: [
      { id: "c0000000-0000-4000-8000-000000000001", organizationId: org, name: "Team", externalId: null },
      { id: "c0000000-0000-4000-8000-000000000002", organizationId: org, name: "Team/Infra", externalId: null },
    ],
    items: [
      { id: "b0000000-0000-4000-8000-000000000001", organizationId: org, type: 1, reprompt: 0, name: "Shared",
        notes: null, favorite: false, collectionIds: ["c0000000-0000-4000-8000-000000000001"],
        login: { uris: [], username: "u", password: "p", totp: null } },
      { id: "b0000000-0000-4000-8000-000000000002", organizationId: org, type: 2, reprompt: 0, name: "Unassigned note",
        notes: "x", favorite: false, collectionIds: [], secureNote: { type: 0 } },
    ],
  };
}

module.exports = { individualVault, orgVault };
