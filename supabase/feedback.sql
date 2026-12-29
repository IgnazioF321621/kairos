-- Raccolta dei feedback di Kairos. L'app può solo aggiungere, tramite kairos_feedback_invia:
-- nessuno legge, modifica o elenca i feedback con la chiave pubblica.
create table public.kairos_feedback (
  id uuid primary key,
  motivo text not null check (motivo in ('non_funziona','non_capisco','idea')),
  testo text not null check (char_length(testo) between 1 and 2000),
  dove jsonb not null default '{}' check (pg_column_size(dove) <= 2000),
  versione text check (char_length(versione) <= 20),
  scritto_il timestamptz not null,
  creato_il timestamptz not null default now(),
  risolto_il timestamptz,
  risolto_in text
);
comment on table public.kairos_feedback is 'Feedback dell''app Kairos per Mac (progetto Kairos). Aperti: risolto_il is null.';

-- La prima copia di Kairos che scrive viene riconosciuta; le altre sono rifiutate. Si conserva solo l'impronta della sua chiave.
create table public.kairos_feedback_mac (
  unico boolean primary key default true check (unico),
  impronta text not null
);
alter table public.kairos_feedback enable row level security;
alter table public.kairos_feedback_mac enable row level security;
revoke all on public.kairos_feedback, public.kairos_feedback_mac from public, anon, authenticated;

create function public.kairos_feedback_invia(p_chiave text, p_id uuid, p_motivo text, p_testo text, p_dove jsonb, p_versione text, p_scritto_il timestamptz)
returns void language plpgsql security definer set search_path = '' as $$
declare v_impronta text;
begin
  if p_chiave is null or p_chiave !~ '^[0-9a-f]{64}$' then raise exception 'chiave non valida'; end if;
  v_impronta := encode(sha256(convert_to(p_chiave, 'UTF8')), 'hex');
  insert into public.kairos_feedback_mac (impronta) values (v_impronta) on conflict (unico) do nothing;
  if not exists (select 1 from public.kairos_feedback_mac m where m.impronta = v_impronta) then raise exception 'Mac non riconosciuto'; end if;
  -- Stesso id: è un nuovo tentativo dello stesso feedback, non un doppione.
  insert into public.kairos_feedback (id, motivo, testo, dove, versione, scritto_il)
  values (p_id, p_motivo, p_testo, coalesce(p_dove, '{}'), p_versione, p_scritto_il) on conflict (id) do nothing;
end $$;
revoke all on function public.kairos_feedback_invia(text, uuid, text, text, jsonb, text, timestamptz) from public, authenticated;
grant execute on function public.kairos_feedback_invia(text, uuid, text, text, jsonb, text, timestamptz) to anon;
