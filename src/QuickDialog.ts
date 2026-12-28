import Dialog from "sap/m/Dialog";
import Link from "sap/m/Link";
import Text from "sap/m/Text";
import ToolbarSpacer from "sap/m/ToolbarSpacer";
import VBox from "sap/m/VBox";
import { ButtonType, InputType } from "sap/m/library";
import ManagedObject from "sap/ui/base/ManagedObject";
import type Control from "sap/ui/core/Control";
import { ValueState } from "sap/ui/core/library";
import ListItem from "sap/ui/core/ListItem";
import Button from "./Button";
import ComboBox from "./ComboBox";
import Input from "./Input";
import Label from "./Label";
import NumberPad from "./NumberPad";
import OverflowToolbar from "./OverflowToolbar";
import { dialogHasFooter } from "./compat";
import { getText } from "./i18n";
import { SizeMode } from "./library";
import { toNumberText } from "./numberText";

export interface IQuickDialogOptions {
	/** the buttons of the dialog, in their order - <code>[Ok]</code> by default */
	actions?: Array<MessageAction | string>;
	/** the title of the dialog */
	title?: string;
	contentWidth?: string;
	contentHeight?: string;
	/** an icon beside the title */
	icon?: string;
	draggable?: boolean;
	/** the value state, which colours the header of the dialog */
	state?: ValueState;
	/** spreads the buttons apart instead of grouping them */
	toolbarSpacer?: boolean;
	/** the action whose button is emphasized */
	emphasizedAction?: MessageAction | string;
	/**
	 * the size of the buttons - the one set for the application with
	 * <code>DefaultSize</code> by default, or <code>M</code>
	 */
	buttonSize?: SizeMode;
}

export enum MessageAction {
	Abort,
	Cancel,
	Close,
	Delete,
	Ignore,
	No,
	Ok,
	Retry,
	Yes,
}

/**
 * What an action says on its button.
 *
 * One of the ready-made actions is named by the library, so it is named in
 * the language the application runs in; the name of the enumeration entry is
 * what finds the text. A string action is a text the application wrote itself
 * and is used as it stands - what it should say is not for the library to
 * decide.
 */
function actionText(action: MessageAction | string): string {
	return typeof action === "string"
		? action
		: getText(`QUICKDIALOG_${MessageAction[action].toUpperCase()}`);
}

/**
 * The size of a control that may have been given one. A control that is handed
 * no size at all takes the one of the application, see DefaultSize; handed an
 * undefined one it would not.
 */
function sized(size?: SizeMode): { size?: SizeMode } {
	return size ? { size: size } : {};
}

/** what a number dialog lets through */
interface NumberLimits {
	min: number;
	max?: number;
	decimals: number;
}

/** the number in a text, null where there is none */
function parseNumber(text: string): number | null {
	return /\d/.test(text) ? Number(text) : null;
}

/** what is wrong with a number, empty where nothing is */
function checkNumber(text: string, limits: NumberLimits): string {
	const { min, max, decimals } = limits;
	const number = parseNumber(text);

	if (number === null) {
		return getText("QUICKDIALOG_NUMBER_MISSING");
	}
	// what was typed counts: "1.000" is no thousand here, but may be meant so
	if ((text.split(".")[1] ?? "").length > decimals) {
		return decimals === 0
			? getText("QUICKDIALOG_NUMBER_WHOLE")
			: getText("QUICKDIALOG_NUMBER_DECIMALS", [decimals]);
	}
	if (number >= min && (max === undefined || number <= max)) {
		return "";
	}

	const lowest = toNumberText(String(min));

	return max === undefined
		? getText("QUICKDIALOG_NUMBER_MIN", [lowest])
		: getText("QUICKDIALOG_NUMBER_RANGE", [lowest, toNumberText(String(max))]);
}

/** the actions of a dialog that was not given any */
const DEFAULT_ACTIONS: Array<MessageAction | string> = [MessageAction.Ok];

/**
 * Ready-made dialogs for touch devices, opened from code - the counterpart of
 * <code>sap.m.MessageBox</code>, with the library's own buttons in the footer
 * so they can be hit with a finger.
 *
 * Every method returns a promise that is resolved with what the user chose,
 * and rejected when the dialog is dismissed with <kbd>Escape</kbd>. The dialog
 * is destroyed once it has closed.
 *
 * @namespace ui5.touch.controls
 */
export default class QuickDialog extends ManagedObject {
	/**
	 * Shows a message with the given actions.
	 *
	 * @returns the action the user chose
	 */
	static show(
		options: {
			message: string;
		} & IQuickDialogOptions,
	): Promise<MessageAction | string> {
		return QuickDialog.open(options, [new Text({ text: options.message })], {
			result: (action) => action,
		});
	}

	/**
	 * Asks for a text. <kbd>Enter</kbd> in the field chooses the emphasized
	 * action, or the first one where none is emphasized.
	 *
	 * @returns the action the user chose and the text of the field
	 */
	static input(
		options: {
			label?: string;
			placeholder?: string;
			value?: string;
			inputSize?: SizeMode;
		} & IQuickDialogOptions,
	): Promise<{
		action: MessageAction | string;
		value: string;
	}> {
		const input = new Input({
			value: options.value,
			placeholder: options.placeholder,
			width: "100%",
			...sized(options.inputSize),
		});

		return QuickDialog.open(
			options,
			[...QuickDialog.createLabel(input, options.label, options.inputSize), input],
			{
				result: (action) => ({ action: action, value: input.getValue() }),
				setUp: (dialog, choose) => {
					dialog.setInitialFocus(input);
					input.attachSubmit(() => {
						choose(QuickDialog.getDefaultAction(options));
					});
				},
			},
		);
	}

	/**
	 * Asks for a number, with a {@link ui5.touch.controls.NumberPad} right in
	 * the dialog. The value that is there is selected, so the first digit
	 * replaces it.
	 *
	 * The default action - the emphasized one, or the first one where none is
	 * emphasized - only gets through with a number that is allowed; otherwise
	 * the dialog stays open and says what is wrong. The enter of the pad and
	 * <kbd>Enter</kbd> stand for it.
	 *
	 * @param options.min the lowest number, <code>0</code> by default. With a
	 *   negative one the pad has a minus.
	 * @param options.max the highest number
	 * @param options.decimals how many decimal places there may be, none by
	 *   default. With some the pad has a decimal separator.
	 * @param options.inputSize the size of the field and of the pad
	 * @returns the action the user chose and the number in the field,
	 *   <code>null</code> where that is none
	 */
	static number(
		options: {
			label?: string;
			placeholder?: string;
			value?: number;
			min?: number;
			max?: number;
			decimals?: number;
			inputSize?: SizeMode;
		} & IQuickDialogOptions,
	): Promise<{
		action: MessageAction | string;
		value: number | null;
	}> {
		const limits: NumberLimits = {
			min: options.min ?? 0,
			max: options.max,
			decimals: options.decimals ?? 0,
		};
		const allOptions: IQuickDialogOptions = {
			...options,
			actions: options.actions ?? [MessageAction.Ok, MessageAction.Cancel],
			emphasizedAction:
				options.emphasizedAction ?? (options.actions ? undefined : MessageAction.Ok),
		};
		const defaultAction = QuickDialog.getDefaultAction(allOptions);
		const input = new Input({
			type: InputType.Number,
			value: options.value === undefined ? "" : String(options.value),
			placeholder: options.placeholder,
			width: "100%",
			liveChange: () => {
				input.setValueState(ValueState.None);
			},
			...sized(options.inputSize),
		});
		const pad = new NumberPad({
			showDecimalSeparator: limits.decimals > 0,
			showSign: limits.min < 0,
			width: "100%",
			...sized(options.inputSize),
		});
		const getInput = () => input.getFocusDomRef() as HTMLInputElement | null;

		// the pad is there, the device does not have to bring one of its own
		input.setProperty("_inputMode", "none");
		pad.typeInto(getInput);

		return QuickDialog.open(
			allOptions,
			[...QuickDialog.createLabel(input, options.label, options.inputSize), input, pad],
			{
				accepts: (action) => {
					const problem =
						action === defaultAction ? checkNumber(input.getValue(), limits) : "";

					if (problem) {
						input.setValueStateText(problem);
						input.setValueState(ValueState.Error);
						input.focus();
					}

					return !problem;
				},
				result: (action) => ({
					action: action,
					value: checkNumber(input.getValue(), limits)
						? null
						: parseNumber(input.getValue()),
				}),
				setUp: (dialog, choose) => {
					const accept = () => {
						choose(defaultAction);
					};

					dialog.addStyleClass("sizedQuickDialogNumber");
					dialog.setInitialFocus(input);
					dialog.attachAfterOpen(() => {
						getInput()?.select();
					});
					input.attachSubmit(accept);
					pad.attachEnter(accept);
				},
			},
		);
	}

	/**
	 * Asks to pick one of the given items - or to type something else, the
	 * field being a {@link ui5.touch.controls.ComboBox}. The
	 * <code>additionalText</code> of an item is shown at the end of its row.
	 *
	 * @returns the action the user chose and the key of the item that is
	 *   picked, empty for anything else
	 */
	static select(
		options: {
			label?: string;
			placeholder?: string;
			selectedKey?: string;
			items: { key: string; text: string; additionalText?: string }[];
			selectSize?: SizeMode;
		} & IQuickDialogOptions,
	): Promise<{
		selectedKey: string;
		action: MessageAction | string;
	}> {
		const comboBox = new ComboBox({
			selectedKey: options.selectedKey,
			placeholder: options.placeholder,
			items: options.items.map(
				(item) =>
					new ListItem({
						key: item.key,
						text: item.text,
						additionalText: item.additionalText,
					}),
			),
			width: "100%",
			showSecondaryValues: true,
			...sized(options.selectSize),
		});

		return QuickDialog.open(
			options,
			[
				...QuickDialog.createLabel(comboBox, options.label, options.selectSize),
				comboBox,
			],
			{
				result: (action) => ({
					selectedKey: comboBox.getSelectedKey(),
					action: action,
				}),
			},
		);
	}

	/**
	 * Shows an error. Defaults to an error value state, an error icon and a
	 * single Close action.
	 *
	 * @returns the action the user chose
	 */
	static error(
		options: {
			message: string;
		} & IQuickDialogOptions,
	): Promise<MessageAction | string> {
		return QuickDialog.show({
			icon: "sap-icon://error",
			...options,
			state: options.state ?? ValueState.Error,
			actions: options.actions ?? [MessageAction.Close],
		});
	}

	/**
	 * Shows an information dialog. Defaults to an information value state,
	 * an information icon and a single Ok action.
	 *
	 * @returns the action the user chose
	 */
	static information(
		options: {
			message: string;
		} & IQuickDialogOptions,
	): Promise<MessageAction | string> {
		return QuickDialog.show({
			icon: "sap-icon://information",
			...options,
			state: options.state ?? ValueState.Information,
			actions: options.actions ?? [MessageAction.Ok],
		});
	}

	/**
	 * Shows a confirmation dialog. Defaults to Yes/No actions with Yes
	 * emphasized and a question mark icon.
	 *
	 * @returns true if the user confirmed (Yes/Ok), false otherwise
	 */
	static async confirm(
		options: {
			message: string;
		} & IQuickDialogOptions,
	): Promise<boolean> {
		const action = await QuickDialog.show({
			icon: "sap-icon://question-mark",
			...options,
			actions: options.actions ?? [MessageAction.Yes, MessageAction.No],
			emphasizedAction: options.emphasizedAction ?? MessageAction.Yes,
		});

		return action === MessageAction.Yes || action === MessageAction.Ok;
	}

	/**
	 * Shows a short message with a link that folds a longer text open.
	 *
	 * The <code>title</code> is the short message here: it is what the dialog
	 * says, so it is not repeated in the header of the dialog.
	 *
	 * @returns the action the user chose
	 */
	static details(
		options: {
			title: string;
			details: string;
		} & IQuickDialogOptions,
	): Promise<MessageAction | string> {
		const link = new Link({
			text: getText("QUICKDIALOG_SHOW_DETAILS"),
		});
		const detailsText = new Text({
			text: options.details,
			visible: false,
		});

		link.attachPress(() => {
			detailsText.setVisible(true);
			link.setVisible(false);
		});

		return QuickDialog.open(
			{ ...options, title: undefined },
			[
				new Text({ text: options.title }).addStyleClass("sapUiSmallMarginBottom"),
				link,
				detailsText,
			],
			{ result: (action) => action },
		);
	}

	/**
	 * Opens a dialog with the given content and the actions as buttons in its
	 * footer.
	 *
	 * The promise is settled once, by the first action that is chosen - a
	 * second tap before the dialog has finished closing changes nothing - and
	 * the dialog is destroyed after it has closed.
	 *
	 * @param options what all dialogs have in common
	 * @param content what the dialog shows
	 * @param handling what a chosen action resolves to, whether the dialog
	 *   lets it through, and what the dialog needs besides
	 */
	private static open<T>(
		options: IQuickDialogOptions,
		content: Control[],
		handling: {
			result: (action: MessageAction | string) => T;
			accepts?: (action: MessageAction | string) => boolean;
			setUp?: (dialog: Dialog, choose: (action: MessageAction | string) => void) => void;
		},
	): Promise<T> {
		return new Promise<T>((resolve, reject) => {
			let settled = false;

			const dialog = new Dialog({
				title: options.title,
				contentWidth: options.contentWidth,
				contentHeight: options.contentHeight,
				icon: options.icon,
				draggable: options.draggable,
				state: options.state,
				content: [new VBox({ items: content })],
				afterClose: () => {
					dialog.destroy();
				},
			}).addStyleClass("sapUiContentPadding");

			const choose = (action: MessageAction | string): void => {
				if (settled || handling.accepts?.(action) === false) {
					return;
				}
				settled = true;
				// read before the dialog goes, the result may come from its
				// content
				const result = handling.result(action);
				dialog.close();
				resolve(result);
			};

			const footer = QuickDialog.createFooter(options, choose);
			if (dialogHasFooter(dialog)) {
				dialog.setFooter(footer);
			} else {
				// UI5 before 1.110: the dialog has no footer aggregation, and
				// its buttons aggregation would squeeze touch-sized buttons
				// into a bar of the standard height - the toolbar goes at the
				// end of the content instead
				dialog.addContent(footer.addStyleClass("sizedQuickDialogContentFooter"));
			}
			dialog.setEscapeHandler(() => {
				if (settled) {
					return;
				}
				settled = true;
				dialog.close();
				reject(new Error("Dialog dismissed"));
			});
			handling.setUp?.(dialog, choose);

			dialog.open();
		});
	}

	/**
	 * The footer of a dialog: one of the library's buttons per action.
	 */
	private static createFooter(
		options: IQuickDialogOptions,
		choose: (action: MessageAction | string) => void,
	): OverflowToolbar {
		const actions = options.actions ?? DEFAULT_ACTIONS;
		const toolbar = new OverflowToolbar(sized(options.buttonSize));

		actions.forEach((action, index) => {
			toolbar.addContent(
				new Button({
					text: actionText(action),
					type:
						options.emphasizedAction === action
							? ButtonType.Emphasized
							: ButtonType.Default,
					press: () => {
						choose(action);
					},
					...sized(options.buttonSize),
				}),
			);

			if (options.toolbarSpacer && index < actions.length - 1) {
				toolbar.addContent(new ToolbarSpacer());
			}
		});

		return toolbar;
	}

	/** the label over the field of a dialog, if it has one */
	private static createLabel(field: Control, label?: string, size?: SizeMode): Control[] {
		return label
			? [new Label({ text: label, labelFor: field, wrapping: true, ...sized(size) })]
			: [];
	}

	/**
	 * The action <kbd>Enter</kbd> stands for: the emphasized one, or the
	 * first one where none is emphasized.
	 */
	private static getDefaultAction(options: IQuickDialogOptions): MessageAction | string {
		return options.emphasizedAction ?? (options.actions ?? DEFAULT_ACTIONS)[0];
	}
}
