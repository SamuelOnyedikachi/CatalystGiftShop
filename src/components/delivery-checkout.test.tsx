import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DeliveryCheckout } from "./delivery-checkout";

afterEach(cleanup);
const items = [{ id: "roses", name: "Roses", qty: 1, price: 10000 }];
function fillDelivery() {
  for (const [id, value] of Object.entries({ customerName: "Test Buyer", email: "buyer@example.com", recipientName: "Test Recipient", country: "US", phone: "+12025550123", address: "123 Main Street", city: "Washington", region: "DC", postal: "20001" })) {
    const input = document.getElementById(`delivery-${id}`);
    if (!input) throw new Error(`Missing input ${id}`);
    fireEvent.change(input, { target: { value } });
  }
}
describe("Delivery before payment", () => {
  it("blocks payment until all required recipient details are valid", () => {
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    render(<DeliveryCheckout items={items} />);
    expect(screen.queryByRole("link", { name: /Pay with Paystack/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Review delivery details/ }));
    expect(screen.queryByRole("link", { name: /Pay with Paystack/ })).toBeNull();
    fillDelivery();
    fireEvent.change(document.getElementById("delivery-postal") as HTMLInputElement, { target: { value: "invalid" } });
    fireEvent.click(screen.getByRole("button", { name: /Review delivery details/ }));
    expect(screen.queryByRole("link", { name: /Pay with Paystack/ })).toBeNull();
    fireEvent.change(document.getElementById("delivery-postal") as HTMLInputElement, { target: { value: "20001" } });
    fireEvent.click(screen.getByRole("button", { name: /Review delivery details/ }));
    expect(screen.getByRole("link", { name: /Pay with Paystack/ })).toHaveAttribute("href", "https://paystack.shop/pay/6amcb4woqa");
    const request = new URL(screen.getByRole("link", { name: /Send delivery request/ }).getAttribute("href") ?? "");
    expect(request.searchParams.get("text")).toContain("123 Main Street");
    expect(request.searchParams.get("text")).toContain("1 × Roses");
  });
  it("requires review again when the cart changes", () => {
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    const { rerender } = render(<DeliveryCheckout items={items} />);
    fillDelivery();
    fireEvent.click(screen.getByRole("button", { name: /Review delivery details/ }));
    expect(screen.getByRole("link", { name: /Pay with Paystack/ })).toBeInTheDocument();
    rerender(<DeliveryCheckout items={[{ ...items[0], id: "roses", name: "Roses", price: 10000, qty: 2 }]} />);
    expect(screen.queryByRole("link", { name: /Pay with Paystack/ })).toBeNull();
  });
});