import { describe, expect, it } from "vitest";
import type { TodoItem, TodoItemStatus } from "../../src/data/todo";
import {
  findDuplicateTodoItems,
  getStatusChangeMove,
  getTodoSwipeAction,
  getTodoToggleAnimationPosition,
} from "../../src/data/todo";

const ACTIVE = "needs_action" as TodoItemStatus;
const COMPLETED = "completed" as TodoItemStatus;

const item = (
  uid: string,
  summary: string,
  status: TodoItemStatus | null = ACTIVE
): TodoItem => ({ uid, summary, status });

describe("getTodoToggleAnimationPosition", () => {
  it.each([-300, 300])(
    "starts without a horizontal jump and ends at the destination (%i)",
    (startY) => {
      expect(getTodoToggleAnimationPosition(0, 360, startY)).toEqual({
        x: 0,
        y: startY,
      });
      const destination = getTodoToggleAnimationPosition(1, 360, startY);
      expect(destination.x).toBe(0);
      expect(destination.y).toBeCloseTo(0);
      expect(getTodoToggleAnimationPosition(0.5, 360, startY)).toEqual({
        x: 180,
        y: startY / 2,
      });
    }
  );

  it("caps the actual curve excursion at 200px, including on wide items", () => {
    for (const width of [240, 400, 1200]) {
      const positions = Array.from({ length: 101 }, (_, i) =>
        getTodoToggleAnimationPosition(i / 100, width, 300)
      );
      expect(Math.max(...positions.map(({ x }) => x))).toBe(
        Math.min(width / 2, 200)
      );
      expect(positions.every(({ x }) => x >= 0 && x <= 200)).toBe(true);
    }
  });

  it("leaves and arrives horizontally", () => {
    const epsilon = 0.00001;
    const departure = getTodoToggleAnimationPosition(epsilon, 360, 300);
    const arrival = getTodoToggleAnimationPosition(1 - epsilon, 360, 300);
    expect(Math.abs((departure.y - 300) / departure.x)).toBeLessThan(0.0001);
    expect(Math.abs(arrival.y / arrival.x)).toBeLessThan(0.0001);
  });
});

describe("findDuplicateTodoItems", () => {
  it("returns nothing when all summaries are unique", () => {
    expect(
      findDuplicateTodoItems([item("1", "Milk"), item("2", "Bread")])
    ).toEqual([]);
  });

  it("ignores case and surrounding or repeated whitespace", () => {
    const items = [
      item("1", "Olive oil"),
      item("2", "  olive   OIL "),
      item("3", "Bread"),
    ];
    expect(findDuplicateTodoItems(items).map((i) => i.uid)).toEqual(["2"]);
  });

  it("keeps the active item when a duplicate is completed", () => {
    const items = [
      item("1", "Milk", COMPLETED),
      item("2", "Milk", ACTIVE),
      item("3", "milk", COMPLETED),
    ];
    expect(findDuplicateTodoItems(items).map((i) => i.uid)).toEqual(["1", "3"]);
  });

  it("keeps the first item when all duplicates are completed", () => {
    const items = [item("1", "Milk", COMPLETED), item("2", "Milk", COMPLETED)];
    expect(findDuplicateTodoItems(items).map((i) => i.uid)).toEqual(["2"]);
  });

  it("does not treat empty summaries as duplicates", () => {
    expect(findDuplicateTodoItems([item("1", " "), item("2", "")])).toEqual([]);
  });
});

describe("getTodoSwipeAction", () => {
  it("completes active items in both directions", () => {
    expect(getTodoSwipeAction(ACTIVE, "start", true)).toBe("complete");
    expect(getTodoSwipeAction(ACTIVE, "end", true)).toBe("complete");
    expect(getTodoSwipeAction(null, "end", true)).toBe("complete");
  });

  it("deletes completed items swiped toward the start", () => {
    expect(getTodoSwipeAction(COMPLETED, "start", true)).toBe("delete");
  });

  it("does nothing toward the start when deleting is not supported", () => {
    expect(getTodoSwipeAction(COMPLETED, "start", false)).toBeUndefined();
  });

  it("reactivates completed items swiped toward the end", () => {
    expect(getTodoSwipeAction(COMPLETED, "end", false)).toBe("uncomplete");
  });
});

describe("getStatusChangeMove", () => {
  const items = [
    item("a", "A"),
    item("b", "B"),
    item("c", "C", COMPLETED),
    item("d", "D", COMPLETED),
  ];

  it("moves a completed item to the top of the completed items", () => {
    expect(getStatusChangeMove(items, "a", COMPLETED)).toEqual({
      index: 1,
      previousUid: "b",
    });
  });

  it("moves a reactivated item to the bottom of the active items", () => {
    expect(getStatusChangeMove(items, "d", ACTIVE)).toEqual({
      index: 2,
      previousUid: "b",
    });
  });

  it("moves to the first position when there is no previous item", () => {
    const list = [item("a", "A", COMPLETED), item("b", "B")];
    expect(getStatusChangeMove(list, "b", COMPLETED)).toEqual({
      index: 0,
      previousUid: undefined,
    });
  });

  it("does not move an item that is already in place", () => {
    expect(getStatusChangeMove(items, "b", COMPLETED)).toBeUndefined();
    expect(getStatusChangeMove(items, "c", ACTIVE)).toBeUndefined();
  });

  it("does not move without other items of the new status", () => {
    const list = [item("a", "A"), item("b", "B")];
    expect(getStatusChangeMove(list, "a", COMPLETED)).toBeUndefined();
  });
});
