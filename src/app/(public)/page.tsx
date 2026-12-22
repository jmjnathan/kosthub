import type { OccupantGender } from "@prisma/client";
import { CatalogFilters } from "@/components/public/CatalogFilters";
import { RoomCard } from "@/components/public/RoomCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { getCatalogRooms, getRoomTypeOptions, PRICE_RANGES } from "@/server/queries/rooms";

export const metadata = { title: "Katalog Kamar Kosong" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const GENDERS: OccupantGender[] = ["MALE", "FEMALE"];

export default async function CatalogPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const gender = one(sp.gender) as OccupantGender | undefined;

  const [rooms, types] = await Promise.all([
    getCatalogRooms({
      q: one(sp.q),
      type: one(sp.type),
      price: one(sp.price),
      gender: gender && GENDERS.includes(gender) ? gender : undefined,
    }),
    getRoomTypeOptions(),
  ]);

  return (
    <>
      <div className="hidden lg:block mb-3">
        <h1 className="text-2xl font-bold text-900 m-0">Kamar Tersedia</h1>
        <p className="text-600 mt-1 mb-0">Pilih kamar, lihat detailnya, lalu reservasi atau jadwalkan survey.</p>
      </div>

      <CatalogFilters
        typeOptions={types.map((t) => ({ label: t.name, value: t.slug }))}
        priceOptions={Object.entries(PRICE_RANGES).map(([value, r]) => ({ label: r.label, value }))}
      />

      {rooms.length === 0 ? (
        <div className="app-card">
          <EmptyState
            icon="pi pi-search"
            title="Tidak ada kamar yang cocok"
            description="Coba ubah kata kunci atau hapus filter."
          />
        </div>
      ) : (
        <div className="grid">
          {rooms.map((room) => (
            <div key={room.id} className="col-12 md:col-6 xl:col-4">
              <RoomCard room={room} />
            </div>
          ))}
        </div>
      )}
    </>
  );
}
