import {
	atEnd,
	deleteText,
	insertText,
	type TextSelection,
} from "ui5/touch/controls/caret";

/**
 * What a key does to a text, without a field around it. A text is written with
 * its caret as "|", a selection stands between two of them.
 */
function text(written: string): TextSelection {
	const [before, selected, after] = written.split("|");

	return after === undefined
		? { value: before + selected, start: before.length, end: before.length }
		: {
				value: before + selected + after,
				start: before.length,
				end: before.length + selected.length,
			};
}

function written({ value, start }: TextSelection): string {
	return `${value.slice(0, start)}|${value.slice(start)}`;
}

QUnit.module("typing at the caret");

QUnit.test("a text goes where the caret is, or in place of the selection", (assert) => {
	const insert = (before: string, inserted: string, maxLength = 0) => {
		const after = insertText(text(before), inserted, maxLength);

		return after && written(after);
	};

	assert.strictEqual(insert("ab|", "c"), "abc|");
	assert.strictEqual(insert("|ab", "c"), "c|ab");
	assert.strictEqual(insert("a|b", "c"), "ac|b");
	assert.strictEqual(insert("a|bc|d", "x"), "ax|d");
	assert.strictEqual(insert("a|b", "c", 2), null, "a full field takes nothing");
	assert.strictEqual(insert("|ab|", "c", 2), "c|", "unless there is room after the selection");
	assert.strictEqual(insert("ab|", "", 2), "ab|");
});

QUnit.test("deleting takes the selection, or one character before the caret", (assert) => {
	const remove = (before: string) => {
		const after = deleteText(text(before));

		return after && written(after);
	};

	assert.strictEqual(remove("abc|"), "ab|");
	assert.strictEqual(remove("a|bc"), "|bc");
	assert.strictEqual(remove("a|bc|d"), "a|d");
	assert.strictEqual(remove("|abc|"), "|");
	assert.strictEqual(remove("|abc"), null, "there is nothing before the caret");
	assert.strictEqual(remove("|"), null);
	assert.strictEqual(remove("a\n|b"), "a|b", "a line break is one");
});

QUnit.test("what one key wrote is deleted as one", (assert) => {
	for (const character of ["\u{1F642}", "\u{1F1E9}\u{1F1EA}", "\u{1F44D}\u{1F3FD}", "\u2764\uFE0F", "\u{1F468}\u200D\u{1F469}\u200D\u{1F467}", "\u00E9"]) {
		assert.strictEqual(deleteText(atEnd(`a${character}`))?.value, "a", character);
	}
	assert.strictEqual(
		deleteText(atEnd("\u{1F1E9}\u{1F1EA}\u{1F1EB}\u{1F1F7}"))?.value,
		"\u{1F1E9}\u{1F1EA}",
		"two flags are two",
	);
});
