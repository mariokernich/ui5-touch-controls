import Event from "sap/ui/base/Event";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { $ElementSettings } from "sap/ui/core/Element";

declare module "./ScanListener" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $ScanListenerSettings extends $ElementSettings {

        /**
         * Whether scans are taken.
         */
        enabled?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * The longest gap between two keys that still counts as a scan, in
        milliseconds. A scanner sends a character every few
        milliseconds, a person takes far longer.
         */
        scanTimeout?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Number of characters a scan has to have at least.
         */
        minLength?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Characters the scanner puts in front of every code. They are cut
        off the reported value.
         */
        prefix?: string | PropertyBindingInfo;

        /**
         * Characters the scanner appends to every code, before the
        <kbd>Enter</kbd>. They are cut off the reported value.
         */
        suffix?: string | PropertyBindingInfo;

        /**
         * Fired when a code was scanned.
         */
        scan?: (event: ScanListener$ScanEvent) => void;
    }

    export default interface ScanListener {

        // property: enabled

        /**
         * Whether scans are taken.
         */
        getEnabled(): boolean;

        /**
         * Whether scans are taken.
         */
        setEnabled(enabled: boolean): this;

        // property: scanTimeout

        /**
         * The longest gap between two keys that still counts as a scan, in
        milliseconds. A scanner sends a character every few
        milliseconds, a person takes far longer.
         */
        getScanTimeout(): number;

        /**
         * The longest gap between two keys that still counts as a scan, in
        milliseconds. A scanner sends a character every few
        milliseconds, a person takes far longer.
         */
        setScanTimeout(scanTimeout: number): this;

        // property: minLength

        /**
         * Number of characters a scan has to have at least.
         */
        getMinLength(): number;

        /**
         * Number of characters a scan has to have at least.
         */
        setMinLength(minLength: number): this;

        // property: prefix

        /**
         * Characters the scanner puts in front of every code. They are cut
        off the reported value.
         */
        getPrefix(): string;

        /**
         * Characters the scanner puts in front of every code. They are cut
        off the reported value.
         */
        setPrefix(prefix: string): this;

        // property: suffix

        /**
         * Characters the scanner appends to every code, before the
        <kbd>Enter</kbd>. They are cut off the reported value.
         */
        getSuffix(): string;

        /**
         * Characters the scanner appends to every code, before the
        <kbd>Enter</kbd>. They are cut off the reported value.
         */
        setSuffix(suffix: string): this;

        // event: scan

        /**
         * Fired when a code was scanned.
         */
        attachScan(fn: (event: ScanListener$ScanEvent) => void, listener?: object): this;

        /**
         * Fired when a code was scanned.
         */
        attachScan<CustomDataType extends object>(data: CustomDataType, fn: (event: ScanListener$ScanEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Fired when a code was scanned.
         */
        detachScan(fn: (event: ScanListener$ScanEvent) => void, listener?: object): this;

        /**
         * Fired when a code was scanned.
         */
        fireScan(parameters?: ScanListener$ScanEventParameters): this;
    }

    /**
     * Interface describing the parameters of ScanListener's 'scan' event.
     * Fired when a code was scanned.
     */
    export interface ScanListener$ScanEventParameters {
        value?: string;
        rawValue?: string;
    }

    /**
     * Type describing the ScanListener's 'scan' event.
     * Fired when a code was scanned.
     */
    export type ScanListener$ScanEvent = Event<ScanListener$ScanEventParameters>;
}
