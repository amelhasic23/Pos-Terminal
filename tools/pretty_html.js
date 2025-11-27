// Simple HTML formatter
// Usage: node pretty_html.js <input.html> [output.html]

const fs = require('fs');
const path = require('path');

function isVoidTag(tag) {
  return /^(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)(\s|>|$)/i.test(tag);
}

function format(html) {
  // Normalize newlines
  html = html.replace(/\r\n/g, '\n');

  // Protect script/style content by placeholders
  const blocks = [];
  html = html.replace(/<(script|style)([\s\S]*?)<\/\1>/gi, function(m){
    blocks.push(m);
    return `<!--BLOCK:${blocks.length-1}-->`;
  });

  const tokens = html.split(/(<[^>]+>)/g).filter(Boolean);
  let indent = 0;
  const out = [];
  const pad = (n)=> '  '.repeat(n);

  tokens.forEach(tok => {
    if (/^<!--BLOCK:\d+-->$/.test(tok)) {
      const idx = parseInt(tok.match(/\d+/)[0],10);
      const content = blocks[idx];
      out.push(pad(indent) + content.trim());
      return;
    }

    if (/^<!--/.test(tok)) {
      // comment
      out.push(pad(indent) + tok.trim());
      return;
    }

    if (/^<\/?\w/.test(tok)) {
      const isClosing = /^<\//.test(tok);
      const isSelfClosing = /\/>\s*$/.test(tok) || isVoidTag(tok.replace(/^<\/?\s*/,'').replace(/\s.*$/,''));

      if (isClosing) {
        indent = Math.max(indent-1,0);
        out.push(pad(indent) + tok.trim());
      } else if (isSelfClosing) {
        out.push(pad(indent) + tok.trim());
      } else {
        out.push(pad(indent) + tok.trim());
        indent++;
      }
    } else {
      // text node
      const txt = tok.replace(/\n\s*/g,' ').trim();
      if (txt.length) out.push(pad(indent) + txt);
    }
  });

  return out.join('\n') + '\n';
}

async function main(){
  const argv = process.argv.slice(2);
  if (!argv[0]){
    console.error('Usage: node pretty_html.js <input.html> [output.html]');
    process.exit(2);
  }
  const inPath = path.resolve(argv[0]);
  const outPath = argv[1] ? path.resolve(argv[1]) : inPath;

  const backupPath = inPath + '.bak';
  try {
    fs.copyFileSync(inPath, backupPath, fs.constants.COPYFILE_EXCL);
    console.log('Backup created:', backupPath);
  } catch(e){
    console.log('Backup skipped (already exists or not needed):', backupPath);
  }

  const html = fs.readFileSync(inPath,'utf8');
  const pretty = format(html);
  fs.writeFileSync(outPath, pretty, 'utf8');
  console.log('Formatted written to:', outPath);
}

main().catch(err=>{console.error(err);process.exit(1);});
