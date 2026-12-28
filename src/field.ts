import type Control from "sap/ui/core/Control";
import type UI5Element from "sap/ui/core/Element";
import type RenderManager from "sap/ui/core/RenderManager";
import { ValueState } from "sap/ui/core/library";
import { SizeMode, sizeClass } from "./library";

/*
 * What the fields have in common in their rendering: the box around the
 * control, the frame in it and the text below that says what is wrong.
 *
 *   <div id="x">             the control, it carries the width and the size
 *     <div id="x-frame">     what looks like a field
 *     <div id="x-stateText"> the text of the value state
 *
 * The frame is there with or without a text. Would it come with the text, the
 * browser would get a new input element while the user is typing in it.
 */

/** a control with a value state and a text that explains it */
export interface StatefulControl extends Control {
	getEnabled(): boolean;
	getEditable?(): boolean;
	getValueState(): ValueState;
	getValueStateText(): string;
}

/** a field that looks like a box, see Field.less */
export interface FramedField extends StatefulControl {
	getSize(): SizeMode;
	getWidth?(): string;
}

/** the value state that is shown - a field nobody can change shows none */
export function getShownValueState(control: StatefulControl): ValueState {
	return control.getEnabled() && (control.getEditable?.() ?? true)
		? control.getValueState()
		: ValueState.None;
}

/** whether there is a text below the field */
export function hasStateText(control: StatefulControl): boolean {
	return (
		getShownValueState(control) !== ValueState.None &&
		control.getValueStateText() !== ""
	);
}

/**
 * The id of the text below the field, or an empty string where there is none.
 *
 * The parent is asked as well, like for the labels: the field of a StepInput
 * is described by the text of the StepInput.
 */
function getDescriptionId(control: StatefulControl): string {
	const aria: { describedby?: string } = {
		describedby: hasStateText(control) ? `${control.getId()}-stateText` : "",
	};
	const parent = control.getParent() as UI5Element | null;

	parent?.enhanceAccessibilityState?.(control, aria);

	return aria.describedby ?? "";
}

/**
 * Names the text below the field on the element that is being rendered, so a
 * screen reader reads it out along with the field.
 */
export function renderDescription(rm: RenderManager, control: StatefulControl): void {
	const id = getDescriptionId(control);

	if (id) {
		rm.attr("aria-describedby", id);
	}
}

/**
 * Tells a screen reader what the value state tells the eye: that the value is
 * wrong, and which text says why. It belongs on the element with the focus.
 */
export function renderValueState(rm: RenderManager, control: StatefulControl): void {
	if (getShownValueState(control) === ValueState.Error) {
		rm.attr("aria-invalid", "true");
	}
	renderDescription(rm, control);
}

/** Renders the text of the value state below the field, if there is one. */
export function renderStateText(rm: RenderManager, control: StatefulControl): void {
	if (!hasStateText(control)) {
		return;
	}

	rm.openStart("div", `${control.getId()}-stateText`);
	rm.class("sizedStateText");
	rm.class(`sizedStateText${getShownValueState(control)}`);
	rm.openEnd();
	rm.text(control.getValueStateText());
	rm.close("div");
}

/**
 * Opens a field and its frame. The frame is left open for the attributes and
 * the content of the control, closeField ends both.
 *
 * @param base the name the style classes of the control start with
 * @param expanded whether what the field opens is open
 */
export function openField(
	rm: RenderManager,
	control: FramedField,
	base: string,
	expanded = false,
): void {
	const valueState = getShownValueState(control);

	rm.openStart("div", control);
	rm.class("sizedField");
	rm.class(base);
	rm.class(sizeClass(control.getSize()));
	const width = control.getWidth?.();
	if (width) {
		rm.style("width", width);
	}
	rm.openEnd();

	rm.openStart("div", `${control.getId()}-frame`);
	rm.class(`${base}Frame`);
	if (!control.getEnabled()) {
		rm.class(`${base}Disabled`);
	} else if (!(control.getEditable?.() ?? true)) {
		rm.class(`${base}Readonly`);
	}
	if (valueState !== ValueState.None) {
		rm.class(`${base}State`);
		rm.class(`${base}${valueState}`);
	}
	if (expanded) {
		rm.class(`${base}Expanded`);
	}
}

/** Closes the frame of a field and the field, with the text between them. */
export function closeField(rm: RenderManager, control: StatefulControl): void {
	rm.close("div");
	renderStateText(rm, control);
	rm.close("div");
}

/** what a field can open, as aria-haspopup calls it */
type PopupRole = "listbox" | "grid";

/**
 * Says on the element with the focus what the field opens, and whether that is
 * open. Kept in step without a rendering by showExpanded.
 *
 * @param popupId the id of what is opened
 */
export function renderExpandable(
	rm: RenderManager,
	popup: PopupRole,
	expanded: boolean,
	popupId: string,
): void {
	rm.attr("role", "combobox");
	rm.attr("aria-haspopup", popup);
	rm.attr("aria-expanded", `${expanded}`);
	if (expanded) {
		rm.attr("aria-controls", popupId);
	}
}

/**
 * Shows whether what a field opens is open, without a re-rendering.
 *
 * @param base the name the style classes of the control start with
 * @param popupId the id of what is open
 */
export function showExpanded(
	control: Control,
	base: string,
	expanded: boolean,
	popupId: string,
): void {
	const focused = control.getFocusDomRef();

	control.getDomRef("frame")?.classList.toggle(`${base}Expanded`, expanded);
	focused?.setAttribute("aria-expanded", `${expanded}`);
	if (expanded) {
		focused?.setAttribute("aria-controls", popupId);
	} else {
		focused?.removeAttribute("aria-controls");
	}
}
