/*
 * What a key of the on-screen keyboard does to a text: it writes and deletes
 * where the caret is, or in place of what is selected.
 */

/** a native field the keyboard can type into */
export type NativeField = HTMLInputElement | HTMLTextAreaElement;

/** a text and what is selected of it; without a selection both are the caret */
export interface TextSelection {
	value: string;
	start: number;
	end: number;
}

/**
 * The last thing a text ends with, as one key press writes it: a flag, a face
 * with its skin tone, a family - or one character. What a string is measured
 * in is none of these, a face alone is two of its units.
 */
const LAST_CHARACTER =
	/(?:\p{Regional_Indicator}{2}|\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*|[^])$/u;

/** the text of a native field and where its caret is */
export function readSelection(field: NativeField): TextSelection {
	const value = field.value;

	return {
		value: value,
		// some types of an input - email, date - do not say where the caret is
		start: field.selectionStart ?? value.length,
		end: field.selectionEnd ?? value.length,
	};
}

/** a text with the caret at its end */
export function atEnd(value: string): TextSelection {
	return { value: value, start: value.length, end: value.length };
}

/**
 * Writes a text at the caret, or in place of the selection.
 *
 * @param maxLength how long the text may get, 0 for any length
 * @returns the new text, null where there is no room for it
 */
export function insertText(
	text: TextSelection,
	inserted: string,
	maxLength: number,
): TextSelection | null {
	const before = text.value.slice(0, text.start) + inserted;
	const value = before + text.value.slice(text.end);

	if (maxLength > 0 && value.length > maxLength) {
		return null;
	}

	return { value: value, start: before.length, end: before.length };
}

/**
 * Deletes the selection, or the character before the caret.
 *
 * @returns the new text, null where there is nothing to delete
 */
export function deleteText(text: TextSelection): TextSelection | null {
	const before = text.value.slice(0, text.start);
	const kept =
		text.start === text.end ? before.replace(LAST_CHARACTER, "") : before;

	if (kept === before && text.start === text.end) {
		return null;
	}

	return {
		value: kept + text.value.slice(text.end),
		start: kept.length,
		end: kept.length,
	};
}

/** Puts the caret into a native field, as far as its type has one. */
export function setCaret(field: NativeField, position: number): void {
	if (field.selectionStart !== null) {
		const caret = Math.min(position, field.value.length);

		field.setSelectionRange(caret, caret);
	}
}

/**
 * Puts a text into a native field the way typing on a real keyboard does: the
 * field reports it with an <code>input</code> event, and the control around
 * it takes it from there.
 */
export function typeInto(field: NativeField, text: TextSelection): void {
	const scrollTop = field.scrollTop;
	const scrollLeft = field.scrollLeft;
	const typesAtEnd = text.start === text.value.length;

	field.value = text.value;
	setCaret(field, text.start);
	field.dispatchEvent(new Event("input", { bubbles: true }));
	// an application that writes the value anew while it is typed - in
	// capitals, say - has moved the caret to the end with it
	setCaret(field, text.start);

	// The browser follows the caret with what is typed on real keys only. At
	// the end of the text the end is what has to be seen, anywhere else the
	// text stays where it was.
	field.scrollTop = typesAtEnd ? field.scrollHeight : scrollTop;
	field.scrollLeft = typesAtEnd ? field.scrollWidth : scrollLeft;
}
