import Event from "sap/ui/base/Event";
import { ValueState } from "sap/ui/core/library";
import { SizeMode } from "ui5/touch/controls/library";
import KeyboardBase from "ui5/touch/controls/KeyboardBase";
import Control from "sap/ui/core/Control";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { $ControlSettings } from "sap/ui/core/Control";

declare module "./PinInput" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $PinInputSettings extends $ControlSettings {

        /**
         * The digits that are entered so far.
         */
        value?: string | PropertyBindingInfo;

        /**
         * How many digits there are.
         */
        length?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Whether dots are shown in place of the digits. A code that is
        used only once can be shown as it is, which makes it easier to
        enter.
         */
        masked?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Indicates whether the user can interact with the control.
         */
        enabled?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Defines whether the value can be changed by the user.
         */
        editable?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Visualizes the validation state, e.g. Error, Warning, Success,
        Information.
         */
        valueState?: ValueState | PropertyBindingInfo | `{${string}}`;

        /**
         * The text below the field that explains the
        <code>valueState</code>, e.g. that the PIN was wrong.
         */
        valueStateText?: string | PropertyBindingInfo;

        /**
         * Touch size of the boxes.
         */
        size?: SizeMode | PropertyBindingInfo | `{${string}}`;

        /**
         * /**
                     * Indicates whether the keyboard in the
                     *
        {@link #getKeyboard keyboard}
         aggregation is shown in
                     * a popover below the field while the field has the focus.
                     *
                     * Without a keyboard in that aggregation the property has no effect.
                     * With one, the device does not bring up its own keyboard.
         */
        showKeyboard?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * /**
                     * The on-screen keyboard shown while the field has the focus, if
                     *
        {@link #getShowKeyboard showKeyboard}
         is set - a
                     *
        {@link ui5.touch.controls.NumberPad}
         as a rule.
         */
        keyboard?: KeyboardBase;

        /**
         * What names the control for a screen reader, see
        <code>aria-labelledby</code>. The label of a form line and one
        with the control in its <code>labelFor</code> do so without
        being listed here.
         */
        ariaLabelledBy?: Control | string | (Control | string)[];

        /**
         * Fired with every digit that is entered or deleted.
         */
        liveChange?: (event: PinInput$LiveChangeEvent) => void;

        /**
         * Fired as soon as the last digit is entered.
         */
        complete?: (event: PinInput$CompleteEvent) => void;

        /**
         * Fired when the value has changed and the user confirms it with
        <kbd>Enter</kbd> or leaves the field, whether all the digits
        are there or not.
         */
        change?: (event: PinInput$ChangeEvent) => void;
    }

    export default interface PinInput {

        // property: value

        /**
         * The digits that are entered so far.
         */
        getValue(): string;

        /**
         * The digits that are entered so far.
         */
        setValue(value: string): this;

        // property: length

        /**
         * How many digits there are.
         */
        getLength(): number;

        /**
         * How many digits there are.
         */
        setLength(length: number): this;

        // property: masked

        /**
         * Whether dots are shown in place of the digits. A code that is
        used only once can be shown as it is, which makes it easier to
        enter.
         */
        getMasked(): boolean;

        /**
         * Whether dots are shown in place of the digits. A code that is
        used only once can be shown as it is, which makes it easier to
        enter.
         */
        setMasked(masked: boolean): this;

        // property: enabled

        /**
         * Indicates whether the user can interact with the control.
         */
        getEnabled(): boolean;

        /**
         * Indicates whether the user can interact with the control.
         */
        setEnabled(enabled: boolean): this;

        // property: editable

        /**
         * Defines whether the value can be changed by the user.
         */
        getEditable(): boolean;

        /**
         * Defines whether the value can be changed by the user.
         */
        setEditable(editable: boolean): this;

        // property: valueState

        /**
         * Visualizes the validation state, e.g. Error, Warning, Success,
        Information.
         */
        getValueState(): ValueState;

        /**
         * Visualizes the validation state, e.g. Error, Warning, Success,
        Information.
         */
        setValueState(valueState: ValueState): this;

        // property: valueStateText

        /**
         * The text below the field that explains the
        <code>valueState</code>, e.g. that the PIN was wrong.
         */
        getValueStateText(): string;

        /**
         * The text below the field that explains the
        <code>valueState</code>, e.g. that the PIN was wrong.
         */
        setValueStateText(valueStateText: string): this;

        // property: size

        /**
         * Touch size of the boxes.
         */
        getSize(): SizeMode;

        /**
         * Touch size of the boxes.
         */
        setSize(size: SizeMode): this;

        // property: showKeyboard

        /**
         * /**
                     * Indicates whether the keyboard in the
                     *
        {@link #getKeyboard keyboard}
         aggregation is shown in
                     * a popover below the field while the field has the focus.
                     *
                     * Without a keyboard in that aggregation the property has no effect.
                     * With one, the device does not bring up its own keyboard.
         */
        getShowKeyboard(): boolean;

        /**
         * /**
                     * Indicates whether the keyboard in the
                     *
        {@link #getKeyboard keyboard}
         aggregation is shown in
                     * a popover below the field while the field has the focus.
                     *
                     * Without a keyboard in that aggregation the property has no effect.
                     * With one, the device does not bring up its own keyboard.
         */
        setShowKeyboard(showKeyboard: boolean): this;

        // aggregation: keyboard

        /**
         * /**
                     * The on-screen keyboard shown while the field has the focus, if
                     *
        {@link #getShowKeyboard showKeyboard}
         is set - a
                     *
        {@link ui5.touch.controls.NumberPad}
         as a rule.
         */
        getKeyboard(): KeyboardBase;

        /**
         * /**
                     * The on-screen keyboard shown while the field has the focus, if
                     *
        {@link #getShowKeyboard showKeyboard}
         is set - a
                     *
        {@link ui5.touch.controls.NumberPad}
         as a rule.
         */
        setKeyboard(keyboard: KeyboardBase): this;

        /**
         * /**
                     * The on-screen keyboard shown while the field has the focus, if
                     *
        {@link #getShowKeyboard showKeyboard}
         is set - a
                     *
        {@link ui5.touch.controls.NumberPad}
         as a rule.
         */
        destroyKeyboard(): this;

        // association: ariaLabelledBy

        /**
         * What names the control for a screen reader, see
        <code>aria-labelledby</code>. The label of a form line and one
        with the control in its <code>labelFor</code> do so without
        being listed here.
         */
        getAriaLabelledBy(): string[];

        /**
         * What names the control for a screen reader, see
        <code>aria-labelledby</code>. The label of a form line and one
        with the control in its <code>labelFor</code> do so without
        being listed here.
         */
        addAriaLabelledBy(ariaLabelledBy: string | Control): this;

        /**
         * What names the control for a screen reader, see
        <code>aria-labelledby</code>. The label of a form line and one
        with the control in its <code>labelFor</code> do so without
        being listed here.
         */
        removeAriaLabelledBy(ariaLabelledBy: number | string | Control): string;

        /**
         * What names the control for a screen reader, see
        <code>aria-labelledby</code>. The label of a form line and one
        with the control in its <code>labelFor</code> do so without
        being listed here.
         */
        removeAllAriaLabelledBy(): string[];

        // event: liveChange

        /**
         * Fired with every digit that is entered or deleted.
         */
        attachLiveChange(fn: (event: PinInput$LiveChangeEvent) => void, listener?: object): this;

        /**
         * Fired with every digit that is entered or deleted.
         */
        attachLiveChange<CustomDataType extends object>(data: CustomDataType, fn: (event: PinInput$LiveChangeEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Fired with every digit that is entered or deleted.
         */
        detachLiveChange(fn: (event: PinInput$LiveChangeEvent) => void, listener?: object): this;

        /**
         * Fired with every digit that is entered or deleted.
         */
        fireLiveChange(parameters?: PinInput$LiveChangeEventParameters): this;

        // event: complete

        /**
         * Fired as soon as the last digit is entered.
         */
        attachComplete(fn: (event: PinInput$CompleteEvent) => void, listener?: object): this;

        /**
         * Fired as soon as the last digit is entered.
         */
        attachComplete<CustomDataType extends object>(data: CustomDataType, fn: (event: PinInput$CompleteEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Fired as soon as the last digit is entered.
         */
        detachComplete(fn: (event: PinInput$CompleteEvent) => void, listener?: object): this;

        /**
         * Fired as soon as the last digit is entered.
         */
        fireComplete(parameters?: PinInput$CompleteEventParameters): this;

        // event: change

        /**
         * Fired when the value has changed and the user confirms it with
        <kbd>Enter</kbd> or leaves the field, whether all the digits
        are there or not.
         */
        attachChange(fn: (event: PinInput$ChangeEvent) => void, listener?: object): this;

        /**
         * Fired when the value has changed and the user confirms it with
        <kbd>Enter</kbd> or leaves the field, whether all the digits
        are there or not.
         */
        attachChange<CustomDataType extends object>(data: CustomDataType, fn: (event: PinInput$ChangeEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Fired when the value has changed and the user confirms it with
        <kbd>Enter</kbd> or leaves the field, whether all the digits
        are there or not.
         */
        detachChange(fn: (event: PinInput$ChangeEvent) => void, listener?: object): this;

        /**
         * Fired when the value has changed and the user confirms it with
        <kbd>Enter</kbd> or leaves the field, whether all the digits
        are there or not.
         */
        fireChange(parameters?: PinInput$ChangeEventParameters): this;
    }

    /**
     * Interface describing the parameters of PinInput's 'liveChange' event.
     * Fired with every digit that is entered or deleted.
     */
    export interface PinInput$LiveChangeEventParameters {
        value?: string;
    }

    /**
     * Interface describing the parameters of PinInput's 'complete' event.
     * Fired as soon as the last digit is entered.
     */
    export interface PinInput$CompleteEventParameters {
        value?: string;
    }

    /**
     * Interface describing the parameters of PinInput's 'change' event.
     * Fired when the value has changed and the user confirms it with
    <kbd>Enter</kbd> or leaves the field, whether all the digits
    are there or not.
     */
    export interface PinInput$ChangeEventParameters {
        value?: string;
    }

    /**
     * Type describing the PinInput's 'liveChange' event.
     * Fired with every digit that is entered or deleted.
     */
    export type PinInput$LiveChangeEvent = Event<PinInput$LiveChangeEventParameters>;

    /**
     * Type describing the PinInput's 'complete' event.
     * Fired as soon as the last digit is entered.
     */
    export type PinInput$CompleteEvent = Event<PinInput$CompleteEventParameters>;

    /**
     * Type describing the PinInput's 'change' event.
     * Fired when the value has changed and the user confirms it with
    <kbd>Enter</kbd> or leaves the field, whether all the digits
    are there or not.
     */
    export type PinInput$ChangeEvent = Event<PinInput$ChangeEventParameters>;
}
