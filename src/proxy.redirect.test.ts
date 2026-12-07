import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import { proxy } from "./proxy";

test("alte Demo-Adresse leitet auf demo.wegaclub.com", async () => {
  const request = new NextRequest(
    "https://asclajen-6y0m.onrender.com/anmelden?next=%2F",
    {
      headers: {
        host: "asclajen-6y0m.onrender.com",
        "x-forwarded-proto": "https",
      },
    },
  );
  const response = await proxy(request);
  assert.equal(response.status, 308);
  assert.equal(
    response.headers.get("location"),
    "https://demo.wegaclub.com/anmelden?next=%2F",
  );
});

test("www.wegaclub.com wird nicht auf die Demo umgeleitet", async () => {
  const previousMode = process.env.SHOWCASE_MODE;
  const previousDomain = process.env.PLATFORM_DOMAIN;
  const previousRenderHost = process.env.RENDER_EXTERNAL_HOSTNAME;
  process.env.SHOWCASE_MODE = "0";
  process.env.PLATFORM_DOMAIN = "wegaclub.com";
  delete process.env.RENDER_EXTERNAL_HOSTNAME;
  try {
    const request = new NextRequest("https://www.wegaclub.com/funktionen", {
      headers: { host: "www.wegaclub.com", "x-forwarded-proto": "https" },
    });
    const response = await proxy(request);
    assert.notEqual(response.status, 308);
    assert.equal(response.headers.get("location"), null);
  } finally {
    if (previousMode === undefined) delete process.env.SHOWCASE_MODE;
    else process.env.SHOWCASE_MODE = previousMode;
    if (previousDomain === undefined) delete process.env.PLATFORM_DOMAIN;
    else process.env.PLATFORM_DOMAIN = previousDomain;
    if (previousRenderHost === undefined) delete process.env.RENDER_EXTERNAL_HOSTNAME;
    else process.env.RENDER_EXTERNAL_HOSTNAME = previousRenderHost;
  }
});
