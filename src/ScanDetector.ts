/*
 * Tells the keys of a barcode scanner from those of a person. A scanner in
 * keyboard wedge mode types a code within a few milliseconds and ends it with
 * Enter; a person is never that fast, not even with two keys.
 */

/** what a scan looks like, as the properties of the controls have it */
export interface ScanSettings {
	/** the longest gap between two keys of a scan, in milliseconds */
	scanTimeout: number;
	/** the shortest code that is a scan */
	minLength: number;
}

/** what a key turned out to be */
export enum ScanKey {
	/** a character that may be the first one of a scan */
	First,
	/** a character that came as fast as a scanner sends it */
	Next,
	/** the Enter that ends a scan */
	Scan,
	/** an Enter of a person */
	Enter,
	/** a key that writes nothing */
	Other,
}

/** the event of the browser, which UI5 wraps into one of its own */
type KeyEvent = KeyboardEvent & { originalEvent?: Event };

export default class ScanDetector {
	/** when the last character was typed */
	private lastKeyTime = -Infinity;
	/** the characters that came in one go so far */
	private characters = "";

	/** what was typed in one go up to now */
	getCharacters(): string {
		return this.characters;
	}

	/** forgets what was typed, the next character is a first one */
	reset(): void {
		this.lastKeyTime = -Infinity;
		this.characters = "";
	}

	/**
	 * Takes the next key.
	 *
	 * What counts is when the key was pressed, not when the page gets to it: a
	 * page that is busy handles the keys late and all at once, which would make
	 * a person look like a scanner - and a scanner like a person.
	 */
	handleKey(event: KeyEvent, settings: ScanSettings): ScanKey {
		const time = (event.originalEvent ?? event).timeStamp;
		const isFast = time - this.lastKeyTime <= settings.scanTimeout;
		const key = event.key ?? "";

		if (key === "Enter") {
			return isFast && this.characters.length >= settings.minLength
				? ScanKey.Scan
				: ScanKey.Enter;
		}
		// Shift goes down in the middle of a scan and is no character of it
		if (key.length !== 1) {
			return ScanKey.Other;
		}

		this.characters = isFast ? this.characters + key : key;
		this.lastKeyTime = time;

		return isFast ? ScanKey.Next : ScanKey.First;
	}
}

/** The code in what a scanner has sent, without the characters around it. */
export function cutFrame(rawValue: string, prefix: string, suffix: string): string {
	let value = rawValue;

	if (prefix && value.startsWith(prefix)) {
		value = value.slice(prefix.length);
	}
	if (suffix && value.endsWith(suffix)) {
		value = value.slice(0, -suffix.length);
	}

	return value;
}
