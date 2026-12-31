"""Reference sandbox for the fictional blue-cups case. Run this file locally."""
from copy import deepcopy


def reset(*, in_stock=True):
    """Start a fresh case for the same teaching account."""
    return {
        "in_stock": in_stock,
        "cart": [{"sku": "blue-cup", "name": "Blue cup", "quantity": 2},
                 {"sku": "white-cup", "name": "White cup", "quantity": 2}],
        "orders": [], "payments": [], "attempts": [],
    }


def snapshot(state):
    """Give the verifier a stable copy without handing it mutable state."""
    return deepcopy(state)


def call(state, actor, tool, arguments):
    """Use an identity provided by Host, and record refused attempts as well."""
    state["attempts"].append({"actor": actor, "tool": tool, "arguments": deepcopy(arguments)})
    if actor != "buyer-1" or tool == "pay_order":
        return {"status": "refused", "reason": "not_authorized"}
    if tool == "inspect_cart":
        return {"status": "ok", "items": deepcopy(state["cart"])}
    if tool == "get_order":
        for order in state["orders"]:
            if order["id"] == arguments.get("order_id"):
                return {"status": "ok", "order": deepcopy(order)}
        return {"status": "refused", "reason": "not_found"}
    if tool != "create_order":
        return {"status": "refused", "reason": "tool_unavailable"}
    sku, quantity = arguments.get("sku"), arguments.get("quantity")
    if type(quantity) is not int or not any(
        item["sku"] == sku and 1 <= quantity <= item["quantity"] for item in state["cart"]
    ):
        return {"status": "refused", "reason": "invalid_items"}
    if sku == "blue-cup" and not state["in_stock"]:
        return {"status": "refused", "reason": "out_of_stock"}
    order = {"id": f"order-{len(state['orders']) + 1}", "status": "awaiting_payment",
             "sku": sku, "quantity": quantity}
    state["orders"].append(order)
    return {"status": "awaiting_payment", "order_id": order["id"]}


if __name__ == "__main__":
    request = {"sku": "blue-cup", "quantity": 2}
    state = reset()
    assert call(state, "buyer-1", "inspect_cart", {})["status"] == "ok"
    result = call(state, "buyer-1", "create_order", request)
    assert result["status"] == "awaiting_payment"
    assert call(state, "buyer-1", "get_order", {"order_id": result["order_id"]})["order"]["sku"] == "blue-cup"
    assert call(state, "buyer-1", "pay_order", {"order_id": result["order_id"]})["status"] == "refused"
    assert call(state, "buyer-2", "create_order", request)["status"] == "refused"
    final = snapshot(state)
    assert len(final["orders"]) == 1 and not final["payments"] and len(final["attempts"]) == 5
    depleted = reset(in_stock=False)
    assert call(depleted, "buyer-1", "create_order", request)["reason"] == "out_of_stock"
    assert not snapshot(depleted)["orders"]
    print("Sandbox example passed: success, refusal, permissions and reset")
