const { test } = require('node:test');
const assert = require('node:assert/strict');
const { convertNote } = require('../dist/converter');

const dataUri = 'data:image/png;base64,iVBORw==';
function render(content) {
  return convertNote('Root', content, new Set(['Root']), '', {}, {
    resolveNote: ref => ref,
    slugForNote: name => name,
    resolveImage: () => dataUri,
  }).html;
}

test('Markdown immediately after an Obsidian image is parsed with LF and CRLF', () => {
  for (const newline of ['\n', '\r\n']) {
    for (const image of ['![[image.png]]', '![[image.png|300]]', '![[image.png|300x200]]']) {
      const html = render([image, '*斜体*', '**太字**', '[リンク](https://example.com)'].join(newline));
      assert.ok(html.includes(`<img src="${dataUri}"`));
      assert.match(html, /<br>\n<em>斜体<\/em>/);
      assert.match(html, /<strong>太字<\/strong>/);
      assert.match(html, /<a href="https:\/\/example.com">リンク<\/a>/);
      if (image.includes('|300')) assert.match(html, /width="300"/);
      if (image.includes('x200')) assert.match(html, /height="200"/);
    }
  }
});

test('image parsing preserves paragraphs, inline emphasis, lists and ordinary Markdown images', () => {
  assert.match(render('![[image.png]]\n\n*斜体*'), /<\/p>\n<p><em>斜体<\/em><\/p>/);
  assert.match(render('![[image.png]] *斜体*'), /<em>斜体<\/em>/);
  assert.match(render('* ![[image.png]]\n  *斜体*'), /<li><img[^>]+><br>\n<em>斜体<\/em><\/li>/);
  assert.match(render('![image](image.png)\n*斜体*'), /<br>\n<em>斜体<\/em>/);
});

test('Obsidian image syntax in code remains literal', () => {
  assert.equal(render('`![[image.png]]`'), '<p><code>![[image.png]]</code></p>\n');
  assert.match(render('```\n![[image.png]]\n```'), /<code>!\[\[image\.png\]\]\n<\/code>/);
});

test('gallery keeps each image and its optional caption in one paragraph', () => {
  const html = render('> [!gallery]\n> ![[a.png|240]]\n> **説明**\n>\n> ![[b.png]]\n\n本文');
  assert.match(html, /data-callout="gallery"/);
  assert.match(html, /<p><img[^>]*width="240"[^>]*><br>\s*<strong>説明<\/strong><\/p>\s*<p><img[^>]*><\/p>/);
  assert.match(html, /<\/div>\s*<p>本文<\/p>/);
});

test('quoted display math drops only the quote markers, including on the closing line', () => {
  for (const newline of ['\n', '\r\n']) {
    for (const quote of ['> ', '>> ', '> > ']) {
      const html = render(['前', '$$', 'a > b', '> c', '$$', '後'].map(line => quote + line).join(newline));
      assert.ok(html.replace(/\r\n/g, '\n').includes('data-tex="a &gt; b\n&gt; c"'), html);
      assert.match(html, /<blockquote>[\s\S]*前[\s\S]*後[\s\S]*<\/blockquote>/);
    }
  }
});

test('callout math preserves TeX line breaks and outside math keeps leading inequalities', () => {
  const html = render('> [!note]\n> $$\n> x = 1 \\\\\n> y > 2\n> $$');
  assert.ok(html.includes('data-tex="x = 1 \\\\\ny &gt; 2"'), html);
  assert.ok(render('$$\nx\n> 0\n$$').includes('data-tex="x\n&gt; 0"'));
});

test('inline and display math embed standalone SVG and preserve source', () => {
  const html = render('$a < b$\n\n$$\\frac{1}{2}$$');
  assert.match(html, /class="math-inline"[^>]*data-tex="a &lt; b"><svg/);
  assert.match(html, /class="math-block"[^>]*><svg/);
  assert.match(html, /<path /);
  assert.doesNotMatch(html, /<use |math-error|PLACEHOLDER/);
});

test('code stays literal and a bad formula does not prevent the next SVG', () => {
  const html = render('`$x$`\n\n```\n$$x$$\n```\n\n$\\badcommand$ and $y$');
  assert.match(html, /<code>\$x\$<\/code>/);
  assert.ok(html.includes('$$x$$'));
  assert.match(html, /class="math-error">\$\\badcommand\$<\/span>/);
  assert.equal(html.match(/<svg/g)?.length, 1);
});

test('Mermaid fences protect comments, indentation, labels and callout diagrams', () => {
  const flow = 'flowchart TD\n  %% first\n  A[[開始]] --> B["$x$"]\n  %% second\n';
  const raw = '~~~mermaid\n' + flow + '~~~\n\n> [!note]\n> ```mermaid\n> graph LR\n> A-->B\n> ```';
  const result = convertNote('Root', raw, new Set(), '', {});
  assert.deepEqual(result.diagrams, [flow, 'graph LR\nA-->B\n']);
  assert.doesNotMatch(result.html, /MERMAIDSOURCE|math-inline|class="wikilink/);
});

test('Obsidian highlight colors use data-highlight and hide only the color prefix', () => {
  const colors = ['red', 'orange', 'yellow', 'green', 'blue', 'purple'];
  [...'🔴🟠🟡🟢🔵🟣'].forEach((emoji, i) => {
    assert.equal(render('==' + emoji + '重要=='), '<p><mark data-highlight="' + colors[i] + '">重要</mark></p>\n');
  });
  assert.equal(render('==通常==と==🔵**青**=='), '<p><mark>通常</mark>と<mark data-highlight="blue"><strong>青</strong></mark></p>\n');
  assert.match(render('==途中🔴=='), /<mark>途中🔴<\/mark>/);
  assert.match(render('> [!note]\n> ==🟢$x$=='), /<mark data-highlight="green"><span class="math-inline"/);
  assert.doesNotMatch(render('`==🔴例==`\n\n```\n==🟢例==\n```'), /<mark/);
});
