import * as monaco from 'monaco-editor/esm/vs/editor/editor.api.js'
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker.js?worker'
import { conf, language } from 'monaco-editor/esm/vs/basic-languages/typescript/typescript.js'
import { brand } from '../config'
import source from '../future.ts?raw'

globalThis.MonacoEnvironment = { getWorker: () => new EditorWorker() }

monaco.languages.register({ id: 'future-ts', extensions: ['.ts'] })
monaco.languages.setLanguageConfiguration('future-ts', conf)
monaco.languages.setMonarchTokensProvider('future-ts', language)
monaco.editor.defineTheme('midnight-amber', {
  base: 'vs-dark',
  inherit: false,
  rules: [
    { token: '', foreground: brand.white.slice(1) },
    { token: 'keyword', foreground: brand.teal.slice(1) },
    { token: 'number', foreground: brand.amber.slice(1) },
    { token: 'string', foreground: brand.amber.slice(1) },
    { token: 'delimiter', foreground: brand.mist.slice(1) },
    { token: 'invalid', foreground: brand.amber.slice(1) },
    { token: 'identifier', foreground: brand.white.slice(1) },
    { token: 'type.identifier', foreground: brand.teal.slice(1) },
  ],
  colors: {
    'editor.background': brand.midnight,
    'editor.foreground': brand.white,
    'editorLineNumber.foreground': brand.mist + 'a0',
    'editorLineNumber.activeForeground': brand.amber,
    'editor.lineHighlightBackground': brand.slate,
    'editorCursor.foreground': brand.amber,
    'editorBracketMatch.background': brand.slate,
    'editorBracketMatch.border': brand.mist,
    'editorBracketHighlight.unexpectedBracket.foreground': brand.amber,
  },
})

const sourceLines = source.split('\n')
const excerptStart = sourceLines.findIndex(line => line.includes('const future ='))
const excerptEnd = sourceLines.findIndex(line => line.includes('return future'))
const lines = sourceLines.slice(excerptStart, excerptEnd + 1).map(line => line.replace(/^  /, ''))
const excerpt = lines.join('\n')
const calls = ['archive', 'disintegrate', 'countdown', 'materialize', 'releaseEnergy', 'igniteFireworks', 'displayMessage']
const callLines = calls.map(call => lines.findIndex(line => line.includes(`future.${call}(`)) + 1)
const offsets = lines.map((_, index) => lines.slice(0, index + 1).join('\n').length)

export class CodeEditor {
  private readonly model = monaco.editor.createModel('', 'future-ts', monaco.Uri.parse('inmemory://reel/future.ts'))
  private readonly editor: monaco.editor.IStandaloneCodeEditor
  private readonly highlight: monaco.editor.IEditorDecorationsCollection
  private readonly caret: monaco.editor.IEditorDecorationsCollection
  private length = -1
  private active = -1
  private caretVisible = false

  constructor(host: HTMLElement) {
    this.editor = monaco.editor.create(host, {
      model: this.model, theme: 'midnight-amber', readOnly: true, domReadOnly: true,
      ariaLabel: 'Live TypeScript source for the animation', fontFamily: brand.mono,
      fontLigatures: false, lineNumbers: number => String(number + excerptStart),
      lineNumbersMinChars: 2, lineDecorationsWidth: 13, glyphMargin: false, folding: false,
      minimap: { enabled: false }, guides: { indentation: false, bracketPairs: false },
      bracketPairColorization: { enabled: false }, matchBrackets: 'never',
      renderLineHighlight: 'none', renderWhitespace: 'none', renderValidationDecorations: 'off',
      selectionHighlight: false, occurrencesHighlight: 'off', overviewRulerLanes: 0,
      scrollBeyondLastLine: false, stickyScroll: { enabled: false }, links: false,
      scrollbar: { vertical: 'hidden', horizontal: 'hidden', handleMouseWheel: false },
      padding: { top: 9, bottom: 8 }, cursorWidth: 0, contextmenu: false,
    })
    this.highlight = this.editor.createDecorationsCollection()
    this.caret = this.editor.createDecorationsCollection()
  }

  resize(width: number) {
    const size = Math.max(10, Math.min(42, width * .032))
    this.editor.updateOptions({ fontSize: size, lineHeight: Math.round(size * 1.53) })
    this.editor.layout()
    this.editor.revealLineInCenterIfOutsideViewport(Math.max(1, this.active), monaco.editor.ScrollType.Immediate)
  }

  render(t: number, marks: readonly number[], playing: boolean) {
    const schedule = [0, marks[1], marks[1] + .28, marks[2], marks[3], marks[4], marks[5]]
    let step = schedule.length - 1
    while (step > 0 && t < schedule[step]) step--
    const targetLine = callLines[step]
    const before = step === 0 ? 0 : offsets[callLines[step - 1] - 1]
    const after = step === schedule.length - 1 ? excerpt.length : offsets[targetLine - 1]
    const elapsed = t - schedule[step]
    const typingDuration = step === 0 ? 2.87 : step === 1 ? .24 : step === 6 ? 1.04 : .47
    const next = Math.min(after, before + Math.floor((after - before) * Math.min(1, elapsed / typingDuration)))
    const changed = next !== this.length
    if (changed) {
      this.model.setValue(excerpt.slice(0, next))
      this.length = next
    }
    const lastLine = this.model.getLineCount()
    const activeLine = Math.min(targetLine, lastLine)
    if (changed || activeLine !== this.active) {
      this.highlight.set([{
        range: new monaco.Range(activeLine, 1, activeLine, 1),
        options: { isWholeLine: true, className: 'executing' },
      }])
      if (activeLine !== this.active || !playing) {
        this.editor.revealLineInCenterIfOutsideViewport(activeLine,
          playing ? monaco.editor.ScrollType.Smooth : monaco.editor.ScrollType.Immediate)
      }
      this.active = activeLine
    }
    const visible = t < 18 && (next < after || Math.floor(t * 2.5) % 2 === 0)
    if (changed || visible !== this.caretVisible) {
      const col = this.model.getLineMaxColumn(lastLine)
      this.caret.set(visible ? [{
        range: new monaco.Range(lastLine, col, lastLine, col),
        options: { after: { content: '\u200b', inlineClassName: 'typed-caret' } },
      }] : [])
      this.caretVisible = visible
    }
  }

  dispose() {
    this.editor.dispose()
    this.model.dispose()
  }
}
