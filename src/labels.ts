import type Control from "sap/ui/core/Control";
import type UI5Element from "sap/ui/core/Element";
import LabelEnablement from "sap/ui/core/LabelEnablement";
import type RenderManager from "sap/ui/core/RenderManager";

/** a control with the association that lists what names it */
export type LabelledControl = Control & { getAriaLabelledBy(): string[] };

/**
 * The ids of what names a control: the labels that point at it, then what the
 * application listed in its <code>ariaLabelledBy</code>.
 *
 * The parent is asked as well, the way the RenderManager does it for the
 * controls of sap.m in its <code>accessibilityState</code>. That is where the
 * line of a form comes in: its label points at the first field only, and the
 * FormElement hands it to the others here - on the newer releases only to a
 * control that has the association.
 */
export function getLabelIds(control: LabelledControl): string[] {
	const listed = control.getAriaLabelledBy();
	const labels = LabelEnablement.getReferencingLabels(control).filter(
		(id) => !listed.includes(id),
	);
	const aria: { labelledby?: string } = {
		labelledby: [...labels, ...listed].join(" "),
	};
	const parent = control.getParent() as UI5Element | null;

	parent?.enhanceAccessibilityState?.(control, aria);

	return (aria.labelledby ?? "").split(" ").filter(Boolean);
}

/**
 * Names the element that is being rendered after the labels of the control.
 *
 * @param ownId the element with what the control says itself, if it says
 *        anything: the labels would replace that, so it is listed after them
 */
export function renderLabels(
	rm: RenderManager,
	control: LabelledControl,
	ownId?: string,
): void {
	const ids = getLabelIds(control);

	if (ids.length > 0) {
		rm.attr("aria-labelledby", (ownId ? [...ids, ownId] : ids).join(" "));
	}
}
