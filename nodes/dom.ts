import { defineNode, z, type NodeDefinition } from '@midscene/test';
import type { Locator, Page } from 'playwright';

const target = z.strictObject({
  selector: z.string().trim().min(1).describe('Playwright selector for a single element.'),
  timeout: z.number().int().positive().optional().describe('Timeout in ms (default 10000).'),
});
const nonEmpty = z.string().min(1);
const oneOrMore = z.union([nonEmpty, z.array(nonEmpty).min(1)]);

export function createDomNodes<TContext>(options: {
  getPage(context: TContext): Page | Promise<Page>;
}): readonly NodeDefinition<any, any, TContext>[] {
  function action<S extends z.ZodObject, R>(
    name: string,
    description: string,
    inputSchema: S,
    run: (element: Locator, input: z.output<S>, timeout: number) => Promise<R>,
  ) {
    return defineNode<S, R, TContext>({
      name: `dom.${name}`,
      title: `DOM: ${name}`,
      description,
      inputSchema,
      async execute({ context, input, signal }) {
        signal.throwIfAborted();
        const page = await options.getPage(context);
        const { selector, timeout = 10_000 } = input as z.output<typeof target>;
        const data = await run(page.locator(selector), input, timeout);
        signal.throwIfAborted();
        return { summary: `dom.${name} ${selector}`, data };
      },
    });
  }

  return [
    action('click', 'Click an element.', target,
      (el, _, timeout) => el.click({ timeout })),
    action('fill', 'Fill an editable element. An empty string clears it.',
      target.extend({ value: z.string() }),
      (el, { value }, timeout) => el.fill(value, { timeout })),
    action('hover', 'Move the pointer over an element.', target,
      (el, _, timeout) => el.hover({ timeout })),
    action('select', 'Select one or more native select options by value.',
      target.extend({ value: oneOrMore }),
      (el, { value }, timeout) => el.selectOption(value, { timeout })),
    action('check', 'Set a checkbox to checked (default) or unchecked.',
      target.extend({ checked: z.boolean().optional() }),
      (el, { checked = true }, timeout) => el.setChecked(checked, { timeout })),
    action('waitFor', 'Wait for the requested DOM state (default visible).',
      target.extend({ state: z.enum(['attached', 'detached', 'visible', 'hidden']).optional() }),
      (el, { state = 'visible' }, timeout) => el.waitFor({ state, timeout })),
    action('getText', 'Return the inner text as data.text.', target,
      async (el, _, timeout) => ({ text: await el.innerText({ timeout }) })),
    action('upload', 'Set files on a file input. Relative paths start at the working directory.',
      target.extend({ files: oneOrMore }),
      (el, { files }, timeout) => el.setInputFiles(files, { timeout })),
    action('expectVisible', 'Require the element to become visible.', target,
      (el, _, timeout) => el.waitFor({ state: 'visible', timeout })),
    action('expectText', 'Require exact text content after trimming outer whitespace.',
      target.extend({ text: z.string() }),
      async (el, { text }, timeout) => {
        const escaped = text.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        await el.filter({ hasText: new RegExp(`^\\s*${escaped}\\s*$`) })
          .waitFor({ state: 'attached', timeout });
      }),
  ];
}
