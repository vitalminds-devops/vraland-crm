import { sql } from "drizzle-orm";
import { contacts } from "@/db/schema";

const contactDealStage = (column: unknown) => sql`(
  select ${column}
  from deal_contacts dc
  join deals d on d.id = dc.deal_id and d.deleted_at is null
  join pipeline_stages ps on ps.id = d.stage_id
  where dc.contact_id = ${contacts.id}
  order by dc.is_primary desc, d.created_at asc
  limit 1
)`;

/** Name of the pipeline stage the contact's deal currently sits in. */
export const contactStageName = sql<string | null>`${contactDealStage(sql`ps.name`)}`;

/** The contact has a live opportunity at one of these stages, by slug, such as "leads". */
export const contactHasDealAt = (slugs: readonly string[]) => sql<boolean>`exists (
  select 1 from deal_contacts dc
  join deals d on d.id = dc.deal_id and d.deleted_at is null
  join pipeline_stages ps on ps.id = d.stage_id
  where dc.contact_id = ${contacts.id} and ps.slug in ${slugs}
)`;

export const contactStagePosition = sql<number | null>`${contactDealStage(sql`ps.position`)}`;

/** One of a contact's opportunities, as the contacts list draws its stage bar. */
export type ContactOpportunity = {
  dealId: string;
  stage: string;
  /** The stage's slug, as "leads" for a lead not yet moved to Opportunity. */
  slug: string;
  /** "open", "won", "lost" or "cancelled". */
  kind: string;
  position: number;
  /** The furthest open stage it ever reached, from its stage history; for a lost one. */
  reached: number | null;
  /** Its development, to tell two opportunities apart. */
  place: string | null;
};

/** Every live opportunity of the contact, the primary one first, then the oldest. */
export const contactOpportunities = sql<ContactOpportunity[]>`coalesce((
  select json_agg(json_build_object(
    'dealId', d.id,
    'stage', ps.name,
    'slug', ps.slug,
    'kind', case when ps.is_won_stage then 'won' when ps.is_lost_stage then 'lost'
      when ps.is_cancelled_stage then 'cancelled' else 'open' end,
    'position', ps.position,
    'reached', (
      select max(hs.position) from deal_stage_history h
      join pipeline_stages hs on hs.id = h.to_stage_id
      where h.deal_id = d.id and not hs.is_lost_stage and not hs.is_cancelled_stage
    ),
    'place', dv.name
  ) order by dc.is_primary desc, d.created_at asc)
  from deal_contacts dc
  join deals d on d.id = dc.deal_id and d.deleted_at is null
  join pipeline_stages ps on ps.id = d.stage_id
  left join developments dv on dv.id = d.development_id
  where dc.contact_id = ${contacts.id}
), '[]'::json)`;

export const contactStageProbability = sql<
  number | null
>`${contactDealStage(sql`ps.default_probability::float`)}`;

/**
 * An active lead: not marked Inactive and not yet converted. New contacts default to Active client,
 * so a null lifecycle counts too. The dashboard and reports share this one rule.
 */
export const activeLead = sql<boolean>`((${contacts.lifecycleStage} is null or ${contacts.lifecycleStage} <> 'inactive') and ${contacts.convertedAt} is null)`;
