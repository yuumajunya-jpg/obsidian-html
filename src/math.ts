import { mathjax } from 'mathjax-full/js/mathjax.js';
import { TeX } from 'mathjax-full/js/input/tex.js';
import { AllPackages } from 'mathjax-full/js/input/tex/AllPackages.js';
import { SVG } from 'mathjax-full/js/output/svg.js';
import { liteAdaptor } from 'mathjax-full/js/adaptors/liteAdaptor.js';
import { RegisterHTMLHandler } from 'mathjax-full/js/handlers/html.js';

const adaptor = liteAdaptor();
RegisterHTMLHandler(adaptor);

// Keep macro definitions local to a note. No HTML commands or runtime extension loading.
export function createMathRenderer() {
  const input = new TeX({
    packages: AllPackages.filter(name => !['html', 'noerrors', 'noundefined'].includes(name)),
    formatError: (_jax: unknown, error: unknown) => { throw error; },
  });
  const document = mathjax.document('', {
    InputJax: input,
    OutputJax: new SVG({ fontCache: 'none' }),
    compileError: (_doc: unknown, _math: unknown, error: unknown) => { throw error; },
  });
  return (tex: string, display: boolean): string => {
    const container = document.convert(tex, { display });
    const svg = adaptor.tags(container, 'svg')[0];
    if (!svg) throw new Error('No SVG output');
    return adaptor.outerHTML(svg);
  };
}
