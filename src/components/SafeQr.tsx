import { Component, type ReactNode } from "react";
import { QRCodeSVG } from "qrcode.react";

type SafeQrProps = { value: string; size?: number; fallback: ReactNode };

/**
 * Error boundary around the QR code: when the session share URL is too long
 * for a QR code the library throws "RangeError: Data too long" during render,
 * which would otherwise crash the whole app. Level "L" maximises capacity;
 * the fallback UI keeps the participant link usable when even that overflows.
 */
export default class SafeQr extends Component<
  SafeQrProps,
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.warn("QR code could not be rendered:", error);
  }
  componentDidUpdate(prev: SafeQrProps) {
    if (this.state.failed && prev.value !== this.props.value)
      this.setState({ failed: false });
  }
  render() {
    if (this.state.failed) return <>{this.props.fallback}</>;
    const { value, size = 240 } = this.props;
    return <QRCodeSVG value={value} size={size} level="L" includeMargin />;
  }
}
