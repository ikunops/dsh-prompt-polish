window.__ModuleLoader__.load({
  id: 'dsh-prompt-polish',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useRef, useState } = React

    const NS = 'promptPolish'
    const ROUTE = '/dsh-prompt-polish/optimize'
    const STYLE_ID = 'dsh-prompt-polish-style'

    const en = {
      action: 'Polish prompt',
      actionTitle: 'Restructure the draft into a clear task brief and write it back',
      busy: 'Polishing…',
      undo: 'Undo',
      undoTitle: 'Restore the draft from before polishing',
      done: 'Polished',
      undoDone: 'Restored',
      failed: 'Polish failed',
      timeout: 'Timed out',
      empty: 'Write something first.',
      busyDraft: 'The draft is not editable right now.',
      hasRefs: 'Remove reference chips before polishing.',
      changed: 'The draft changed while polishing; the result was not applied.',
    }

    const zh = {
      action: '优化提示词',
      actionTitle: '把输入框里的需求梳理成更清晰、更准确的任务说明',
      busy: '优化中…',
      undo: '撤销',
      undoTitle: '恢复优化前的草稿',
      done: '已优化',
      undoDone: '已撤销',
      failed: '优化失败',
      timeout: '超时',
      empty: '先写点内容',
      busyDraft: '输入框当前不可编辑',
      hasRefs: '草稿里有引用，先移除再优化',
      changed: '草稿已变，未替换',
    }

    let translate = (key) => key

    const CSS = [
      '.dpp{display:inline-flex;align-items:center;gap:6px;min-width:0}',
      '.dpp-button{display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 9px;border-radius:99px;border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-secondary);font:500 11px/1 system-ui,-apple-system,"Segoe UI",sans-serif;cursor:pointer;user-select:none;white-space:nowrap}',
      '.dpp-button:hover:not(:disabled){color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-brand-primary)}',
      '.dpp-button:disabled{opacity:.45;cursor:default}',
      '.dpp-button.is-busy{opacity:.75;cursor:wait}',
      '.dpp-undo{border:0;background:transparent;padding:0 2px;color:var(--dsw-alias-label-tertiary);font:400 11px/1 system-ui,-apple-system,"Segoe UI",sans-serif;cursor:pointer;text-decoration:underline;white-space:nowrap}',
      '.dpp-undo:hover{color:var(--dsw-alias-label-primary)}',
      '.dpp-note{font:400 11px/1.2 system-ui,-apple-system,"Segoe UI",sans-serif;white-space:nowrap}',
      '.dpp-note-ok{color:var(--dsw-alias-state-success-primary)}',
      '.dpp-note-info{color:var(--dsw-alias-label-tertiary)}',
      '.dpp-note-error{color:var(--dsw-alias-state-error-primary)}',
    ].join('\n')

    function installStyles() {
      if (document.getElementById(STYLE_ID) !== null) return () => {}
      const style = document.createElement('style')
      style.id = STYLE_ID
      style.textContent = CSS
      document.head.append(style)
      return () => { style.remove() }
    }

    function PromptPolishButton(props) {
      const t = props.t
      const draft = props.useInput((state) => state.draft)
      const phase = props.useInput((state) => state.phase)
      const referenceCount = props.useInput((state) => state.occurrences.length)
      const modelSelection = props.useProjection('modelSelection')
      const [busy, setBusy] = useState(false)
      const [undo, setUndo] = useState(null)
      const [notice, setNotice] = useState(null)
      const draftRef = useRef(draft)
      draftRef.current = draft

      useEffect(() => {
        if (undo !== null && draft !== undo.after) setUndo(null)
      }, [draft, undo])

      useEffect(() => {
        if (notice === null) return undefined
        const timer = window.setTimeout(() => setNotice(null), notice.kind === 'error' ? 6000 : 3000)
        return () => window.clearTimeout(timer)
      }, [notice])

      const disabled = busy || phase !== 'plain' || draft.trim() === '' || referenceCount > 0
      const title = referenceCount > 0
        ? t('hasRefs')
        : phase !== 'plain'
          ? t('busyDraft')
          : draft.trim() === ''
            ? t('empty')
            : t('actionTitle')

      const run = async () => {
        if (busy) return
        const before = draftRef.current
        if (before.trim() === '') return
        setBusy(true)
        setNotice(null)
        const controller = new AbortController()
        const timer = window.setTimeout(() => controller.abort(), 100000)
        try {
          const next = modelSelection && modelSelection.next ? modelSelection.next : null
          const selection = next && next.provider && next.model
            ? {
              provider: next.provider,
              model: next.model,
              ...(next.reasoningEffort ? { reasoningEffort: next.reasoningEffort } : {}),
            }
            : null
          const response = await fetch(ROUTE, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ text: before, selection, sessionId: props.sessionId }),
            signal: controller.signal,
          })
          const data = await response.json().catch(() => null)
          if (!response.ok || data === null || data.ok !== true || typeof data.text !== 'string') {
            const message = data && (data.message || data.error) ? String(data.message || data.error) : 'HTTP ' + response.status
            throw new Error(message)
          }
          if (draftRef.current !== before) {
            setNotice({ kind: 'error', text: t('changed') })
            return
          }
          props.inputActions.setDraft(data.text)
          setUndo({ before, after: data.text })
          setNotice({ kind: 'ok', text: t('done'), detail: data.model || '' })
        } catch (error) {
          const aborted = error && error.name === 'AbortError'
          const message = String((error && error.message) || error)
          setNotice({ kind: 'error', text: aborted ? t('timeout') : (message || t('failed')), detail: message })
        } finally {
          window.clearTimeout(timer)
          setBusy(false)
        }
      }

      const undoNow = () => {
        if (undo === null) return
        props.inputActions.setDraft(undo.before)
        setUndo(null)
        setNotice({ kind: 'info', text: t('undoDone') })
      }

      const icon = h('svg', {
        width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true,
      },
        h('path', { d: 'M8 1.8l1.45 3.9 3.9 1.45-3.9 1.45L8 12.5 6.55 8.6l-3.9-1.45 3.9-1.45L8 1.8z', fill: 'currentColor' }),
        h('path', { d: 'M12.7 10.4l.55 1.45 1.45.55-1.45.55-.55 1.45-.55-1.45-1.45-.55 1.45-.55.55-1.45z', fill: 'currentColor', opacity: 0.75 }),
      )

      const button = h('button', {
        type: 'button',
        className: 'dpp-button' + (busy ? ' is-busy' : ''),
        disabled,
        title,
        'aria-label': t('action'),
        onClick: () => { void run() },
      }, icon, h('span', null, busy ? t('busy') : t('action')))

      const undoButton = undo === null ? null : h('button', {
        type: 'button',
        className: 'dpp-undo',
        title: t('undoTitle'),
        onClick: undoNow,
      }, t('undo'))

      const note = notice === null ? null : h('span', {
        className: 'dpp-note dpp-note-' + notice.kind,
        role: 'status',
        title: notice.detail || '',
      }, notice.text)

      return h('span', { className: 'dpp' }, button, undoButton, note)
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        translate = ctx.locale.bind(NS)
        ctx.effect(() => ctx.locale.register(NS, { en, zh }))
        ctx.effect(installStyles)
        ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register({
          name: 'conversation.input.right',
          id: 'prompt-polish',
          order: 41,
          label: () => translate('action'),
          locale: NS,
        }, PromptPolishButton)))
      },
    }
  },
})
