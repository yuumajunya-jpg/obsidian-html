import type { Mermaid } from 'mermaid';

// This function also runs in the CLI's isolated browser page. Keep it self-contained.
export async function drawDiagram(
  { source, theme }: { source: string; theme: string },
  engine: Mermaid = (window as any).mermaid,
): Promise<string> {
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-10000px;top:0;width:1000px;visibility:hidden';
  document.body.appendChild(host);
  try {
    engine.initialize({
      startOnLoad: false, securityLevel: 'strict', suppressErrorRendering: true,
      theme: theme === 'dark' ? 'dark' : 'default',
      htmlLabels: false,
    });
    const { svg } = await engine.render('diagram' + crypto.getRandomValues(new Uint32Array(2)).join(''), source, host);
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
    const root = doc.documentElement;
    if (root.localName !== 'svg') throw new Error('Mermaid returned invalid SVG');
    // Use intrinsic dimensions even in viewers that ignore CSS inside SVG images.
    const box = root.getAttribute('viewBox')?.split(/[ ,]+/).map(Number);
    if (box && box[2] > 0 && box[3] > 0) {
      root.setAttribute('width', String(box[2]));
      root.setAttribute('height', String(box[3]));
    }
    return new XMLSerializer().serializeToString(root);
  } finally {
    host.remove();
  }
}
