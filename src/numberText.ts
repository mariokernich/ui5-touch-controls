import Locale from "sap/ui/core/Locale";
import LocaleData from "sap/ui/core/LocaleData";
import { getLanguage } from "./compat";

/*
 * A number the way it is read and written in a field.
 *
 * A native number field does this on its own: it shows the decimal separator
 * of the user and hands out a point. It says nothing about its caret though,
 * so with an on-screen keyboard the field is a plain one, and this is what it
 * needs besides.
 */

/** the decimal separator of the language the application runs in */
export function getDecimalSeparator(): string {
	return LocaleData.getInstance(new Locale(getLanguage())).getNumberSymbol("decimal");
}

/**
 * The number in what was typed, with a point as the decimal separator: the
 * digits, a minus in front of them and the first separator. Everything else is
 * left out, as a native number field does not take it either.
 */
export function toNumberValue(text: string): string {
	const sign = /^\s*-/.test(text) ? "-" : "";
	const [whole, ...fraction] = text
		.replace(/,/g, ".")
		.replace(/[^\d.]/g, "")
		.split(".");

	return sign + whole + (fraction.length > 0 ? `.${fraction.join("")}` : "");
}

/** The number as the user reads it, with the separator of the language. */
export function toNumberText(value: string): string {
	return value.replace(".", getDecimalSeparator());
}
