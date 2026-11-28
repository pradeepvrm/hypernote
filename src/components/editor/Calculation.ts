import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";

/**
 * Inline calculations: type `12*4=` and the answer is filled in automatically.
 * Supports + - * / and the × ÷ symbols.
 */
export const Calculation = Extension.create({
  name: "calculation",

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey("hyperCalculation"),
        props: {
          handleTextInput(view, from, to, text) {
            if (text !== "=") return false;
            const { $from } = view.state.selection;
            if (!$from.parent.isTextblock) return false;

            const before = $from.parent.textBetween(0, $from.parentOffset, undefined, "\ufffc");
            const match = before.match(
              /(-?\d+(?:\.\d+)?)\s*([+\-*/×÷])\s*(-?\d+(?:\.\d+)?)\s*$/,
            );
            if (!match) return false;

            const a = Number(match[1]);
            const b = Number(match[3]);
            const op = match[2];
            let result: number;
            if (op === "+" || op === "-") result = op === "+" ? a + b : a - b;
            else if (op === "*" || op === "×") result = a * b;
            else result = a / b;
            if (!Number.isFinite(result)) return false;

            const rounded = Math.round(result * 1e10) / 1e10;
            view.dispatch(view.state.tr.insertText(`=${rounded}`, from, to));
            return true;
          },
        },
      }),
    ];
  },
});
