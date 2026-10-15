import { fetchTicketStubs, mintTicketStubIfNeeded } from "./ticket-vault";

describe("Ticket Vault System", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  test("fetchTicketStubs returns empty list initially", async () => {
    const stubs = await fetchTicketStubs();
    expect(stubs).toEqual([]);
  });

  test("does not mint ticket if watch progress is less than 80%", async () => {
    const playback = { currentTime: 30, duration: 100 }; // 30%
    const source = { name: "test-movie.mp4", kind: "file" };
    const result = await mintTicketStubIfNeeded(playback, source);
    expect(result).toBeNull();
  });

  test("mints collectible ticket stub when watch progress reaches >= 80%", async () => {
    const playback = { currentTime: 85, duration: 100 }; // 85%
    const source = { name: "Interstellar Odyssey.mp4", kind: "file" };
    const stub = await mintTicketStubIfNeeded(playback, source);

    expect(stub).not.toBeNull();
    expect(stub.movie_title).toBe("Interstellar Odyssey");
    expect(stub.runtime_seconds).toBe(100);
    expect(stub.seat_row).toBeDefined();
    expect(stub.seat_number).toBeDefined();
    expect(stub.dominant_colors).toBeDefined();

    // Verify stub is saved to storage
    const list = await fetchTicketStubs();
    expect(list.length).toBe(1);
    expect(list[0].id).toBe(stub.id);
  });
});
