import Event from "sap/ui/base/Event";
import { ValueState } from "sap/ui/core/library";
import { CSSSize } from "sap/ui/core/library";
import { SizeMode } from "ui5/touch/controls/library";
import KeyboardBase from "ui5/touch/controls/KeyboardBase";
import Control from "sap/ui/core/Control";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { $ControlSettings } from "sap/ui/core/Control";

declare module "./TimePicker" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $TimePickerSettings extends $ControlSettings {

        /**
         * The time as a string, in <code>valueFormat</code>.
         */
        value?: string | PropertyBindingInfo;

        /**
         * The time as a <code>Date</code> object. Only the time part is
        evaluated.
         */
        dateValue?: (object | null) | PropertyBindingInfo | `{${string}}`;

        /**
         * Format of <code>value</code>. This is what a model sees.
         */
        valueFormat?: string | PropertyBindingInfo;

        /**
         * Format shown in the field. Besides a pattern the styles
        <code>short</code>, <code>medium</code>, <code>long</code> and
        <code>full</code> are accepted, which follow the current locale.
         */
        displayFormat?: string | PropertyBindingInfo;

        /**
         * Step of the minutes column, e.g. <code>5</code> for a column of
        00, 05, 10 ...
         */
        minutesStep?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Placeholder text shown while the field is empty.
         */
        placeholder?: string | PropertyBindingInfo;

        /**
         * Indicates whether the user can interact with the control.
         */
        enabled?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Defines whether the time can be changed by the user. A read-only
        time picker shows its value without the icon.
         */
        editable?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Visualizes the validation state, e.g. Error, Warning, Success,
        Information.
         */
        valueState?: ValueState | PropertyBindingInfo | `{${string}}`;

        /**
         * The text below the field that explains the
        <code>valueState</code>, e.g. what is wrong with the value.
         */
        valueStateText?: string | PropertyBindingInfo;

        /**
         * Width of the field.
         */
        width?: CSSSize | PropertyBindingInfo | `{${string}}`;

        /**
         * Touch size of the field and of the entries in the columns.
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
         is set.
                     *
                     * The keyboard types into this field, where the caret is or in place
                     * of what is selected. Its Enter key takes over what was typed and
                     * fires <code>change</code>. It gives way to the columns while
                     * those are open.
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
         * Fired when the time is changed - after picking in the popover or
        by typing into the field.
         */
        change?: (event: TimePicker$ChangeEvent) => void;
    }

    export default interface TimePicker {

        // property: value

        /**
         * The time as a string, in <code>valueFormat</code>.
         */
        getValue(): string;

        /**
         * The time as a string, in <code>valueFormat</code>.
         */
        setValue(value: string): this;

        // property: dateValue

        /**
         * The time as a <code>Date</code> object. Only the time part is
        evaluated.
         */
        getDateValue(): object | null;

        /**
         * The time as a <code>Date</code> object. Only the time part is
        evaluated.
         */
        setDateValue(dateValue: object | null): this;

        // property: valueFormat

        /**
         * Format of <code>value</code>. This is what a model sees.
         */
        getValueFormat(): string;

        /**
         * Format of <code>value</code>. This is what a model sees.
         */
        setValueFormat(valueFormat: string): this;

        // property: displayFormat

        /**
         * Format shown in the field. Besides a pattern the styles
        <code>short</code>, <code>medium</code>, <code>long</code> and
        <code>full</code> are accepted, which follow the current locale.
         */
        getDisplayFormat(): string;

        /**
         * Format shown in the field. Besides a pattern the styles
        <code>short</code>, <code>medium</code>, <code>long</code> and
        <code>full</code> are accepted, which follow the current locale.
         */
        setDisplayFormat(displayFormat: string): this;

        // property: minutesStep

        /**
         * Step of the minutes column, e.g. <code>5</code> for a column of
        00, 05, 10 ...
         */
        getMinutesStep(): number;

        /**
         * Step of the minutes column, e.g. <code>5</code> for a column of
        00, 05, 10 ...
         */
        setMinutesStep(minutesStep: number): this;

        // property: placeholder

        /**
         * Placeholder text shown while the field is empty.
         */
        getPlaceholder(): string;

        /**
         * Placeholder text shown while the field is empty.
         */
        setPlaceholder(placeholder: string): this;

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
         * Defines whether the time can be changed by the user. A read-only
        time picker shows its value without the icon.
         */
        getEditable(): boolean;

        /**
         * Defines whether the time can be changed by the user. A read-only
        time picker shows its value without the icon.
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
        <code>valueState</code>, e.g. what is wrong with the value.
         */
        getValueStateText(): string;

        /**
         * The text below the field that explains the
        <code>valueState</code>, e.g. what is wrong with the value.
         */
        setValueStateText(valueStateText: string): this;

        // property: width

        /**
         * Width of the field.
         */
        getWidth(): CSSSize;

        /**
         * Width of the field.
         */
        setWidth(width: CSSSize): this;

        // property: size

        /**
         * Touch size of the field and of the entries in the columns.
         */
        getSize(): SizeMode;

        /**
         * Touch size of the field and of the entries in the columns.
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
         is set.
                     *
                     * The keyboard types into this field, where the caret is or in place
                     * of what is selected. Its Enter key takes over what was typed and
                     * fires <code>change</code>. It gives way to the columns while
                     * those are open.
         */
        getKeyboard(): KeyboardBase;

        /**
         * /**
                     * The on-screen keyboard shown while the field has the focus, if
                     *
        {@link #getShowKeyboard showKeyboard}
         is set.
                     *
                     * The keyboard types into this field, where the caret is or in place
                     * of what is selected. Its Enter key takes over what was typed and
                     * fires <code>change</code>. It gives way to the columns while
                     * those are open.
         */
        setKeyboard(keyboard: KeyboardBase): this;

        /**
         * /**
                     * The on-screen keyboard shown while the field has the focus, if
                     *
        {@link #getShowKeyboard showKeyboard}
         is set.
                     *
                     * The keyboard types into this field, where the caret is or in place
                     * of what is selected. Its Enter key takes over what was typed and
                     * fires <code>change</code>. It gives way to the columns while
                     * those are open.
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

        // event: change

        /**
         * Fired when the time is changed - after picking in the popover or
        by typing into the field.
         */
        attachChange(fn: (event: TimePicker$ChangeEvent) => void, listener?: object): this;

        /**
         * Fired when the time is changed - after picking in the popover or
        by typing into the field.
         */
        attachChange<CustomDataType extends object>(data: CustomDataType, fn: (event: TimePicker$ChangeEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Fired when the time is changed - after picking in the popover or
        by typing into the field.
         */
        detachChange(fn: (event: TimePicker$ChangeEvent) => void, listener?: object): this;

        /**
         * Fired when the time is changed - after picking in the popover or
        by typing into the field.
         */
        fireChange(parameters?: TimePicker$ChangeEventParameters): this;
    }

    /**
     * Interface describing the parameters of TimePicker's 'change' event.
     * Fired when the time is changed - after picking in the popover or
    by typing into the field.
     */
    export interface TimePicker$ChangeEventParameters {
        value?: string;
        dateValue?: object | null;
        valid?: boolean;
    }

    /**
     * Type describing the TimePicker's 'change' event.
     * Fired when the time is changed - after picking in the popover or
    by typing into the field.
     */
    export type TimePicker$ChangeEvent = Event<TimePicker$ChangeEventParameters>;
}
