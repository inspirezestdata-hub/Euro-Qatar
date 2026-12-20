import fs from 'fs';
import path from 'path';

const ROOT_DIR = process.cwd();

function walkFiles(dirPath) {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(full));
    } else if (entry.isFile() && /\.(js|jsx)$/i.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

describe('Phase 8 security and Firebase config audit', () => {
  it('verifies .gitignore excludes env secrets and service account keys', () => {
    const gitignore = fs.readFileSync(path.join(ROOT_DIR, '.gitignore'), 'utf8');
    expect(gitignore).toContain('.env.local');
    expect(gitignore).toContain('functions/.env');
    expect(gitignore).toContain('*serviceAccountKey*.json');
    expect(gitignore).toContain('*firebase-adminsdk*.json');
  });

  it('verifies mobile .env.example exposes no Meta WhatsApp secrets or admin keys', () => {
    const envExample = fs.readFileSync(path.join(ROOT_DIR, '.env.example'), 'utf8');
    expect(envExample).not.toMatch(/WHATSAPP_APP_SECRET/);
    expect(envExample).not.toMatch(/WHATSAPP_ACCESS_TOKEN/);
    expect(envExample).not.toMatch(/WHATSAPP_VERIFY_TOKEN/);
    expect(envExample).not.toMatch(/PRIVATE_KEY/i);
  });

  it('verifies client src/ contains no backend WhatsApp secrets or firebase-admin imports', () => {
    const srcFiles = walkFiles(path.join(ROOT_DIR, 'src')).filter(
      (f) => !f.endsWith('securityAudit.test.js')
    );

    for (const filePath of srcFiles) {
      const content = fs.readFileSync(filePath, 'utf8');
      expect(content).not.toMatch(
        /WHATSAPP_APP_SECRET|WHATSAPP_ACCESS_TOKEN|WHATSAPP_VERIFY_TOKEN|firebase-admin/
      );
    }
  });

  it('verifies firestore.rules enforces manager-only authorization and safe collection guards', () => {
    const rules = fs.readFileSync(path.join(ROOT_DIR, 'firestore.rules'), 'utf8');

    expect(rules).toContain("rules_version = '2';");
    expect(rules).toContain('function isAuthorizedManager()');
    expect(rules).toContain(".data.role == 'manager'");
    expect(rules).toContain('match /users/{userId}');
    expect(rules).toContain('request.resource.data.role == resource.data.role');
    expect(rules).toContain('request.resource.data.uid == resource.data.uid');
    expect(rules).toContain('match /incomingMessages/{messageId}');
    expect(rules).toContain('allow create, delete: if false;');
    expect(rules).toContain('match /bookings/{bookingId}');
    expect(rules).toContain('isValidBookingStatus(request.resource.data.status)');
    expect(rules).toContain('match /settings/{settingId}');
    expect(rules).toContain('allow delete: if false;');
    expect(rules).toContain('match /{document=**}');
  });

  it('verifies firestore.indexes.json declares composite indexes for bookings, messages, drivers, and assignments', () => {
    const raw = fs.readFileSync(path.join(ROOT_DIR, 'firestore.indexes.json'), 'utf8');
    const parsed = JSON.parse(raw);

    expect(Array.isArray(parsed.indexes)).toBe(true);
    const collections = parsed.indexes.map((idx) => idx.collectionGroup);
    expect(collections).toContain('bookings');
    expect(collections).toContain('incomingMessages');
    expect(collections).toContain('drivers');
    expect(collections).toContain('assignments');
    expect(parsed.indexes).toHaveLength(7);
  });
});
