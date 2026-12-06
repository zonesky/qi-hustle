import fs from 'node:fs';
import path from 'node:path';

interface AuditViolation {
  file: string;
  line: number;
  rule:
    | 'micro_font'
    | 'pure_black'
    | 'forbidden_font'
    | 'unused_papercraft_ui_asset'
    | 'legacy_hud_css'
    | 'raw_board_emoji';
  snippet: string;
}

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'src');
const INDEX_HTML = path.join(ROOT, 'index.html');
const MANIFEST_PATH = path.join(SRC_DIR, 'data', 'assetsManifest.ts');

const TEXT_ARBITRARY_RE = /text-\[(\d+(?:\.\d+)?)(px|rem)\]/g;
const PURE_BLACK_RE = /#000000\b|#000\b(?![0-9a-fA-F])/g;
const FORBIDDEN_FONT_RE = /\b(?:Zen\s*Maru(?:\s*Gothic)?|Sono)\b/i;
const LEGACY_HUD_CSS_RE =
  /\b(?:qh-btn-3d|qh-wood-plank|qh-washi-tape(?:-mint)?|qh-receipt-slip|qh-receipt-serrated)\b|bg-gradient-to-/;
const RAW_BOARD_EMOJI_RE = /🔥|❄️|🕸️|🪨/;
const HUD_AUDIT_FILES = new Set([
  path.join('src', 'components', 'hud', 'TopHud.tsx'),
  path.join('src', 'components', 'hud', 'JokerBar.tsx'),
  path.join('src', 'components', 'hud', 'OrderCards.tsx'),
]);
const BOARD_AUDIT_FILE = path.join('src', 'components', 'board', 'GameBoard.tsx');

function collectFiles(dir: string, exts: Set<string>): string[] {
  const out: string[] = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectFiles(full, exts));
    } else if (exts.has(path.extname(entry.name))) {
      out.push(full);
    }
  }
  return out;
}

function isCommentLine(line: string): boolean {
  const trimmed = line.trim();
  return (
    trimmed.startsWith('//') ||
    trimmed.startsWith('/*') ||
    trimmed.startsWith('*') ||
    trimmed.startsWith('{/*')
  );
}

function stripInlineCommentForBlackCheck(line: string): string {
  // Strip JS/CSS single-line comments or JSX comments for color literal checking
  return line
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/\/\/.*$/, '');
}

function main(): void {
  const files = collectFiles(SRC_DIR, new Set(['.ts', '.tsx', '.css']));
  if (fs.existsSync(INDEX_HTML)) {
    files.push(INDEX_HTML);
  }

  const violations: AuditViolation[] = [];

  for (const filePath of files) {
    const rel = path.relative(ROOT, filePath);
    const ext = path.extname(filePath);
    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.split(/\r?\n/);

    for (let i = 0; i < lines.length; i++) {
      const rawLine = lines[i]!;
      const lineNum = i + 1;

      // 1. Arbitrary Tailwind font-size < 12px
      TEXT_ARBITRARY_RE.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = TEXT_ARBITRARY_RE.exec(rawLine)) !== null) {
        const val = Number.parseFloat(m[1]!);
        const unit = m[2]!;
        const px = unit === 'rem' ? val * 16 : val;
        if (px < 12) {
          violations.push({
            file: rel,
            line: lineNum,
            rule: 'micro_font',
            snippet: m[0],
          });
        }
      }

      // 2. Pure black (#000000 / #000) in .tsx / .css (excluding comments)
      if ((ext === '.tsx' || ext === '.css') && !isCommentLine(rawLine)) {
        const codePart = stripInlineCommentForBlackCheck(rawLine);
        PURE_BLACK_RE.lastIndex = 0;
        const blackMatch = PURE_BLACK_RE.exec(codePart);
        if (blackMatch) {
          violations.push({
            file: rel,
            line: lineNum,
            rule: 'pure_black',
            snippet: blackMatch[0],
          });
        }
      }

      // 3. Forbidden secondary font families (Zen Maru / Sono)
      if (FORBIDDEN_FONT_RE.test(rawLine)) {
        violations.push({
          file: rel,
          line: lineNum,
          rule: 'forbidden_font',
          snippet: rawLine.trim().slice(0, 100),
        });
      }

      // 4. Legacy v1.8 HUD CSS / gradients in HUD components
      if (HUD_AUDIT_FILES.has(rel) && !isCommentLine(rawLine)) {
        const codePart = stripInlineCommentForBlackCheck(rawLine);
        const legacyMatch = LEGACY_HUD_CSS_RE.exec(codePart);
        if (legacyMatch) {
          violations.push({
            file: rel,
            line: lineNum,
            rule: 'legacy_hud_css',
            snippet: legacyMatch[0],
          });
        }
      }

      // 5. Raw terrain/obstacle emojis in GameBoard
      if (rel === BOARD_AUDIT_FILE && !isCommentLine(rawLine)) {
        const codePart = stripInlineCommentForBlackCheck(rawLine);
        const emojiMatch = RAW_BOARD_EMOJI_RE.exec(codePart);
        if (emojiMatch) {
          violations.push({
            file: rel,
            line: lineNum,
            rule: 'raw_board_emoji',
            snippet: emojiMatch[0],
          });
        }
      }
    }
  }

  // 6. All approved /assets/papercraft/ui/* keys must be wired in src/components/
  if (fs.existsSync(MANIFEST_PATH)) {
    const manifestLines = fs.readFileSync(MANIFEST_PATH, 'utf-8').split(/\r?\n/);
    const componentFiles = collectFiles(path.join(SRC_DIR, 'components'), new Set(['.ts', '.tsx']));
    const componentsBlob = componentFiles.map((f) => fs.readFileSync(f, 'utf-8')).join('\n');
    const uiKeyRe = /^\s*(ui_[a-z0-9_]+)\s*:\s*\{[^}]*path:\s*'\/assets\/papercraft\/ui\/[^']+'[^}]*status:\s*'approved'/;

    for (let i = 0; i < manifestLines.length; i++) {
      const m = uiKeyRe.exec(manifestLines[i]!);
      if (!m) continue;
      const key = m[1]!;
      if (key === 'ui_paper_desk_tile') continue; // wired in src/index.css
      if (!componentsBlob.includes(key)) {
        violations.push({
          file: path.relative(ROOT, MANIFEST_PATH),
          line: i + 1,
          rule: 'unused_papercraft_ui_asset',
          snippet: key,
        });
      }
    }
  }

  const ok = violations.length === 0;
  const summary = {
    ok,
    scannedFiles: files.length,
    violationCount: violations.length,
    violations,
  };

  console.log(JSON.stringify(summary, null, 2));
  if (!ok) {
    process.exitCode = 1;
  }
}

main();
