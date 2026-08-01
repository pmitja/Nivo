import { noIndexMetadata } from "@/lib/seo";
import { UnsubscribeForm } from "./unsubscribe-form";

export const metadata = noIndexMetadata;

export default function UnsubscribePage() {
  return (
    <main className="min-h-screen bg-[#F7F6FB] px-5 py-10 text-[#16151D]">
      <div className="mx-auto flex min-h-[calc(100vh-80px)] max-w-[900px] items-center justify-center">
        <section className="w-full rounded-[28px] border border-[#E7E4EF] bg-white p-6 shadow-[0_28px_70px_rgba(20,19,29,.10)] md:p-10">
          <div className="mx-auto max-w-[560px] text-center">
            <div className="text-[30px] font-extrabold leading-tight tracking-[-.03em] md:text-[40px]">
              Odjava od SMS sporočil
            </div>
            <p className="mt-3 text-[17px] font-semibold leading-7 text-[#686473]">
              Vnesite svojo telefonsko številko in nehali vam bomo pošiljati sporočila.
            </p>
          </div>

          <div className="mx-auto mt-8 max-w-[560px] rounded-[22px] border border-[#E8E5EF] bg-[#FBFAFF] p-5 md:p-6">
            <UnsubscribeForm />
          </div>

          <p className="mx-auto mt-6 max-w-[560px] text-center text-xs font-semibold leading-5 text-[#8A8694]">
            Odjava velja za vsa podjetja, ki so vam prek Obrtia pošiljala sporočila. Če vas obrtnik pokliče ali piše
            osebno, se na to odjava ne nanaša.
          </p>
        </section>
      </div>
    </main>
  );
}
