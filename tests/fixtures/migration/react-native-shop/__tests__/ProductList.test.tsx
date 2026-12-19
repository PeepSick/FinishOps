import { render } from "@testing-library/react-native";
import { ProductList } from "../src/screens/ProductList";
it("renders products", () => { expect(render(<ProductList />)).toBeTruthy(); });
