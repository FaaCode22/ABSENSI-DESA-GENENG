import { NextRequest, NextResponse } from "next/server";
import { KesalahanOtorisasi } from "@/lib/auth/pengguna";

export function responsKesalahan(error: unknown): NextResponse {
  if (error instanceof KesalahanOtorisasi) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  const pesan = error instanceof Error ? error.message : "Permintaan tidak dapat diproses.";
  return NextResponse.json({ error: pesan }, { status: 400 });
}

// Bungkus route handler: tangkap KesalahanOtorisasi dan error lain menjadi respons JSON Indonesia.
export function tangani<T>(handler: (request: NextRequest) => Promise<T>) {
  return async (request: NextRequest): Promise<T | NextResponse> => {
    try {
      return await handler(request);
    } catch (error) {
      return responsKesalahan(error);
    }
  };
}
