/**
 * An Effect schema as a Ritmo codec: decodes saved JSON, encodes values back
 * to it, and exposes Standard JSON Schema v1 so `ritmo-devtools lint` can
 * fingerprint the saved shape (the helper from the Ritmo skill's
 * `references/effect.md`). Every
 * saved component and resource in `schema.ts` passes its schema through it.
 */
import { Schema } from "effect"

export const codec = <S extends Schema.Top & { readonly DecodingServices: never; readonly EncodingServices: never }>(schema: S) => {
  const json = Schema.toCodecJson(schema)
  return {
    "~standard": Schema.toStandardJSONSchemaV1(Schema.toStandardSchemaV1(json))["~standard"],
    "~encode": Schema.toStandardSchemaV1(Schema.flip(json))
  }
}
