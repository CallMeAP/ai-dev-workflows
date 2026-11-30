import { test } from 'claude-code/testing'

// Prints the terminal band as plain text, for people reviewing the scene.
const textOf = (node: unknown): string => {
  if (typeof node === 'string') return node
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (node !== null && typeof node === 'object') {
    const element = node as { children?: unknown; props?: { children?: unknown } }
    return textOf(element.children ?? element.props?.children)
  }
  return ''
}

const KEYS = ['garland', 'ridge', 'sky', 'roof', 'trees', 'ground', 'deep', 'pond']

test('render the band', async ($, on) => {
  let at = 0
  let full = 0
  on('state.get', (_, e) => ({
    value: { value: e.key === 'isOn' ? true : e.key === 'tick' ? at : e.key === 'percent' ? full : 0, version: 1 },
  }))
  const out: string[] = []
  for (const percent of [0, 80]) {
    for (const maxRows of [3, 4, 6, 7, 8]) {
      for (const columns of [60, 80, 120, 160]) {
        // A few ticks across Santa's round and the sledder's.
        for (const tick of [0, 9, 12, 40, 60, 71, 80]) {
          at = tick
          full = percent
          const ui = await $.ui.mount({
            plugin: 'christmas-lights', component: 'AbovePrompt', surface: 'terminal',
            props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows, bodyColumns: columns, scroll: { offset: 0, bodyRows: 4 }, view: {} },
          })
          out.push(`=== maxRows ${maxRows}, ${columns} columns, tick ${tick}, context ${percent}% ===`)
          for (const key of KEYS) {
            const row = await ui.find({ key })
            if (row !== undefined) out.push(`${key.padEnd(7)}|${textOf(row.children)}|`)
          }
          await ui.unmount()
        }
      }
    }
  }
  console.log('RENDER-BEGIN\n' + out.join('\n') + '\nRENDER-END')
})
