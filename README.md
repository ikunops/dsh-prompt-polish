# Prompt polish

Adds a **优化提示词 / Polish prompt** button in the composer toolbar, right beside the memory-mode badge (`记忆接管`). Click it once and the draft is turned into a clear, complete task brief and written back to the composer; an **撤销 / Undo** link restores the previous draft.

## What the button does

1. Reads the current draft from the composer.
2. Sends it to `POST /dsh-prompt-polish/optimize`.
3. The Host asks a model to understand the intent and fill a fixed JSON outline — allowing reasonable expansion (fill in implied steps, constraints, acceptance criteria, and turn colloquial wording into precise terminology; additions must follow from the goal):
   - `goal` — the one-sentence goal
   - `context` — background and known facts
   - `constraints` — constraints and prohibitions
   - `deliverables` — deliverables
   - `acceptance` — acceptance criteria
   - `assumptions` — reasonable additions and inferences
   - `openQuestions` — only genuinely blocking ambiguities
4. The Host assembles the final Markdown prompt itself and checks that every protected token from the original (paths, URLs, backticked code, quoted text, numbers) is still present and that the result did not balloon in size.
5. On success, the result replaces the draft with `inputActions.setDraft`; **Undo** puts the previous draft back. If the model is unavailable or its output fails the gate, an error is shown and the draft is left untouched.

The button is disabled while the draft is empty, while the input is in a non-plain phase (submitting, a claimed slash command, …), or while the draft contains reference chips — `setDraft` would remove those chips, so they must be removed first.

## Cross-model baseline

The optimizer does not rely on the selected model being strong:

- **Fixed outline first, model second.** The shape (sections, ordering, Markdown) comes from Host code; the model only supplies strings inside a validated JSON object. A weak model cannot break the layout.
- **Tolerant JSON intake.** Field names have a synonym map, and a JSON answer whose keys match none of the outline still gets a generic sectioned rendering instead of being rejected.
- **Programmatic accuracy gate.** Every path, URL, number, backticked code span, and quoted phrase in the original must still appear in the result (full-width and half-width punctuation/letters compare equal, so a model normalizing `：` to `:` is not rejected); output length is capped relative to the input. A model output that fails this gate is rejected.
- **Reasonable expansion is part of the brief.** The prompt explicitly tells the model to understand what the user really wants and fill in what a competent executor would need — implied steps, constraints, acceptance criteria — and to replace non-technical wording with precise terms (for example turning “左移右移” into a pixel/coordinate description). This is not a bare compression pass.
- **No fallback write-back.** If no model is available, every candidate call fails, or the output fails the gate, the request returns an error and the draft is left untouched. Nothing half-optimized is written back; the button still reports the failure instead of doing nothing.
- **Optional pinned optimizer model.** By default the optimizer uses the session's current model. To decouple quality from the conversation model, pin a dedicated model in the plugin config:

```yaml
# ~/.dsh/profiles/desktop/cordis.patch.yml
- id: prompt-polish
  config:
    optimizer:
      provider: free
      model: global:deepseek-v4.1-flash-free
```

  The pinned model is tried first; if it fails, the Host falls back to the session model and then to the default model, and finally reports the error. `timeoutMs` (default 45000 per attempt) and `optimizerProvider` / `optimizerModel` (flat shorthand) are also accepted. A transient failure (429/5xx/timeout) is retried once.

The Host calls the model with `temperature: 0` and the lowest reasoning effort the model advertises, because this is a short rewrite task.

## Limits

- A model call is made when the button is clicked (one call, plus a possible fallback attempt when the first candidate fails). The request goes to the LLM provider already configured in DSH; nothing else leaves the machine.
- The draft is replaced as plain text. Inline reference chips are not supported (the button is disabled while any are present); quote blocks become ordinary Markdown text.
- Inputs over 12000 characters are refused with a message.
- This is a UI convenience, not a system prompt change; the plugin does not touch sessions, tools, or the model's system prompt.

## Install

This is a DeepSeek Harness Desktop bundle. Install the directory from **Plugins → Add plugin**, or with `plugin_manager install_bundle` pointing at this directory. It is a local development bundle, not an npm package.

## License

Dual-licensed, pick one:

- **AGPL-3.0-only** — free, if you keep the source open, including when you serve
  a modified version over a network. Full text in [`LICENSE`](LICENSE).
- **Commercial license** — paid, if you want to keep your changes closed. See
  [`COMMERCIAL.md`](COMMERCIAL.md).

Commercial-license contact: **308492886@qq.com**, or open an issue titled
`commercial license` in this repository.

Copyright (c) 2026 ikunops.
