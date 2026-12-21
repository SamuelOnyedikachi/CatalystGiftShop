import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DeliveryForm } from "./delivery-form";

afterEach(cleanup);

it("keeps North American and European destinations available after selecting a search result", () => {
  render(<DeliveryForm onReview={vi.fn()} />);
  const search = screen.getByLabelText("Find a country / region");
  const country = screen.getByLabelText("Country / Region");
  fireEvent.change(search, { target: { value: "Canada" } });
  fireEvent.change(country, { target: { value: "CA" } });
  expect(search).toHaveValue("");
  for (const name of ["United States", "Canada", "Mexico", "United Kingdom", "France", "Germany", "Italy", "Spain"]) {
    expect(screen.getByRole("option", { name })).toBeInTheDocument();
  }
  fireEvent.change(search, { target: { value: "Europe" } });
  expect(screen.getByRole("option", { name: "France" })).toBeInTheDocument();
  expect(screen.queryByRole("option", { name: "United States" })).toBeNull();
}, 30000);

it("shows the selected country's calling code and its customs ID field", () => {
  render(<DeliveryForm onReview={vi.fn()} />);
  fireEvent.change(screen.getByLabelText("Country / Region"), { target: { value: "BR" } });
  expect(screen.getByTestId("phone-prefix")).toHaveTextContent("BR +55");
  expect(screen.getByLabelText("Tax ID number (CPF or CNPJ)")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Country / Region"), { target: { value: "US" } });
  expect(screen.getByTestId("phone-prefix")).toHaveTextContent("US +1");
  expect(screen.queryByLabelText("Tax ID number (CPF or CNPJ)")).toBeNull();
});