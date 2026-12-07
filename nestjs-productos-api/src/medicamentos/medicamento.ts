/**
 * Paso 5 (reto): recurso estilo FHIR R4 Medication, simplificado
 * (https://hl7.org/fhir/R4/medication.html).
 *
 * Solo los elementos que pide la guía: resourceType, id, code.text y status. Los demás elementos
 * del recurso completo (meta, text, identifier, manufacturer, form, amount, ingredient, batch...)
 * se dejan fuera a propósito; la lista está en BITACORA.md.
 *
 * No se agrega code.coding: un código SNOMED CT o RxNorm solo se pondría verificado en la fuente
 * oficial, y un código inventado es peor que ninguno.
 */

/** Value set obligatorio de Medication.status (https://hl7.org/fhir/R4/valueset-medication-status.html). */
export const ESTADOS_MEDICAMENTO = [
  'active',
  'inactive',
  'entered-in-error',
] as const;
export type EstadoMedicamento = (typeof ESTADOS_MEDICAMENTO)[number];

/** Tipo de dato id de FHIR (https://hl7.org/fhir/R4/datatypes.html#id). */
export const FORMATO_ID_FHIR = /^[A-Za-z0-9\-.]{1,64}$/;

export interface CodeableConcept {
  text: string;
}

export interface Medication {
  resourceType: 'Medication';
  id: string;
  code: CodeableConcept;
  status: EstadoMedicamento;
}
