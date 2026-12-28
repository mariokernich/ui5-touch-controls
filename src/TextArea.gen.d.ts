import Event from "sap/ui/base/Event";
import { ValueState } from "sap/ui/core/library";
import { CSSSize } from "sap/ui/core/library";
import { SizeMode } from "ui5/touch/controls/library";
import KeyboardBase from "ui5/touch/controls/KeyboardBase";
import Control from "sap/ui/core/Control";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { $ControlSettings } from "sap/ui/core/Control";

declare module "./TextArea" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $TextAreaSettings extends $ControlSettings {

        /**
         * The value of the text area.
         */
        value?: string | PropertyBindingInfo;

        /**
         * Placeholder text shown when the text area is empty.
         */
        placeholder?: string | PropertyBindingInfo;

        /**
         * Number of visible text lines.
         */
        rows?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Maximum number of characters. Value <code>0</code> means unlimited.
         */
        maxLength?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Indicates whether the user can interact with the control.
         */
        enabled?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Defines whether the control value can be modified.
         */
        editable?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Visualizes the validation state, e.g. Error, Warning, Success, Information.
         */
        valueState?: ValueState | PropertyBindingInfo | `{${string}}`;

        /**
         * The text below the field that explains the
        <code>valueState</code>, e.g. what is wrong with the value.
         */
        valueStateText?: string | PropertyBindingInfo;

        /**
         * Width of the text area.
         */
        width?: CSSSize | PropertyBindingInfo | `{${string}}`;

        /**
         * Height of the text area. If set, it overrules the
        <code>rows</code> property.
         */
        height?: CSSSize | PropertyBindingInfo | `{${string}}`;

        /**
         * Touch size of the text area.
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
                     * of what is selected. Every key press fires
                     * <code>liveChange</code> and its Enter key adds a line break, as
                     * Enter does in a multi-line field. The <code>maxLength</code> of the
                     * field is handed down to it.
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
         * Fired when the value of the text area has changed and the focus
        leaves the field.
         */
        change?: (event: TextArea$ChangeEvent) => void;

        /**
         * Fired when the value of the text area is changed by user
        interaction - each keystroke, delete, paste, etc.
         */
        liveChange?: (event: TextArea$LiveChangeEvent) => void;
    }

    export default interface TextArea {

        // property: value

        /**
         * The value of the text area.
         */
        getValue(): string;

        /**
         * The value of the text area.
         */
        setValue(value: string): this;

        // property: placeholder

        /**
         * Placeholder text shown when the text area is empty.
         */
        getPlaceholder(): string;

        /**
         * Placeholder text shown when the text area is empty.
         */
        setPlaceholder(placeholder: string): this;

        // property: rows

        /**
         * Number of visible text lines.
         */
        getRows(): number;

        /**
         * Number of visible text lines.
         */
        setRows(rows: number): this;

        // property: maxLength

        /**
         * Maximum number of characters. Value <code>0</code> means unlimited.
         */
        getMaxLength(): number;

        /**
         * Maximum number of characters. Value <code>0</code> means unlimited.
         */
        setMaxLength(maxLength: number): this;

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
         * Defines whether the control value can be modified.
         */
        getEditable(): boolean;

        /**
         * Defines whether the control value can be modified.
         */
        setEditable(editable: boolean): this;

        // property: valueState

        /**
         * Visualizes the validation state, e.g. Error, Warning, Success, Information.
         */
        getValueState(): ValueState;

        /**
         * Visualizes the validation state, e.g. Error, Warning, Success, Information.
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
         * Width of the text area.
         */
        getWidth(): CSSSize;

        /**
         * Width of the text area.
         */
        setWidth(width: CSSSize): this;

        // property: height

        /**
         * Height of the text area. If set, it overrules the
        <code>rows</code> property.
         */
        getHeight(): CSSSize;

        /**
         * Height of the text area. If set, it overrules the
        <code>rows</code> property.
         */
        setHeight(height: CSSSize): this;

        // property: size

        /**
         * Touch size of the text area.
         */
        getSize(): SizeMode;

        /**
         * Touch size of the text area.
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
                     * of what is selected. Every key press fires
                     * <code>liveChange</code> and its Enter key adds a line break, as
                     * Enter does in a multi-line field. The <code>maxLength</code> of the
                     * field is handed down to it.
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
                     * of what is selected. Every key press fires
                     * <code>liveChange</code> and its Enter key adds a line break, as
                     * Enter does in a multi-line field. The <code>maxLength</code> of the
                     * field is handed down to it.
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
                     * of what is selected. Every key press fires
                     * <code>liveChange</code> and its Enter key adds a line break, as
                     * Enter does in a multi-line field. The <code>maxLength</code> of the
                     * field is handed down to it.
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
         * Fired when the value of the text area has changed and the focus
        leaves the field.
         */
        attachChange(fn: (event: TextArea$ChangeEvent) => void, listener?: object): this;

        /**
         * Fired when the value of the text area has changed and the focus
        leaves the field.
         */
        attachChange<CustomDataType extends object>(data: CustomDataType, fn: (event: TextArea$ChangeEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Fired when the value of the text area has changed and the focus
        leaves the field.
         */
        detachChange(fn: (event: TextArea$ChangeEvent) => void, listener?: object): this;

        /**
         * Fired when the value of the text area has changed and the focus
        leaves the field.
         */
        fireChange(parameters?: TextArea$ChangeEventParameters): this;

        // event: liveChange

        /**
         * Fired when the value of the text area is changed by user
        interaction - each keystroke, delete, paste, etc.
         */
        attachLiveChange(fn: (event: TextArea$LiveChangeEvent) => void, listener?: object): this;

        /**
         * Fired when the value of the text area is changed by user
        interaction - each keystroke, delete, paste, etc.
         */
        attachLiveChange<CustomDataType extends object>(data: CustomDataType, fn: (event: TextArea$LiveChangeEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Fired when the value of the text area is changed by user
        interaction - each keystroke, delete, paste, etc.
         */
        detachLiveChange(fn: (event: TextArea$LiveChangeEvent) => void, listener?: object): this;

        /**
         * Fired when the value of the text area is changed by user
        interaction - each keystroke, delete, paste, etc.
         */
        fireLiveChange(parameters?: TextArea$LiveChangeEventParameters): this;
    }

    /**
     * Interface describing the parameters of TextArea's 'change' event.
     * Fired when the value of the text area has changed and the focus
    leaves the field.
     */
    export interface TextArea$ChangeEventParameters {
        value?: string;
    }

    /**
     * Interface describing the parameters of TextArea's 'liveChange' event.
     * Fired when the value of the text area is changed by user
    interaction - each keystroke, delete, paste, etc.
     */
    export interface TextArea$LiveChangeEventParameters {
        value?: string;
    }

    /**
     * Type describing the TextArea's 'change' event.
     * Fired when the value of the text area has changed and the focus
    leaves the field.
     */
    export type TextArea$ChangeEvent = Event<TextArea$ChangeEventParameters>;

    /**
     * Type describing the TextArea's 'liveChange' event.
     * Fired when the value of the text area is changed by user
    interaction - each keystroke, delete, paste, etc.
     */
    export type TextArea$LiveChangeEvent = Event<TextArea$LiveChangeEventParameters>;
}
