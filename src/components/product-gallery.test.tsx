import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ProductGallery } from "./product-gallery";
afterEach(cleanup);
it("lets customers browse every uploaded product photo", () => {
  render(<ProductGallery product={{ name: "Ring", image: "first.jpg", images: ["second.jpg", "third.jpg"] }} />);
  fireEvent.click(screen.getByRole("button", { name: "Next product photo" }));
  expect(screen.getByRole("img", { name: "Ring — photo 2" })).toHaveAttribute("src", "second.jpg");
  fireEvent.click(screen.getByRole("button", { name: "View product photo 3" }));
  expect(screen.getByRole("img", { name: "Ring — photo 3" })).toHaveAttribute("src", "third.jpg");
});