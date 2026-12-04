'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { useForm, type FieldErrors } from 'react-hook-form';
import { Button } from '@promos/ui-kit';
import { Field, fieldAria } from '@/components/form/Field';
import { ApiError, apiFetch } from '@/lib/api-client';
import { TIPO_LABELS } from '../format';
import {
  PARAMETROS_VACIOS,
  TIPOS_PROMOCION,
  promocionInputSchema,
  type PromocionFormValues,
  type PromocionInput,
  type TipoPromocion,
} from '../schema';
import type { Categoria, Producto, Promocion } from '../types';
import { ConflictoPanel } from './ConflictoPanel';
import styles from './PromocionForm.module.scss';

interface Props {
  categorias: Categoria[];
  productos: Producto[];
  /** Si viene, el formulario edita esta promoción; si no, crea una nueva. */
  promocion?: Promocion;
  /** Fecha de hoy (YYYY-MM-DD) para el valor inicial de una promoción nueva. */
  hoy: string;
}

type Feedback = { tipo: 'ok' | 'error'; mensaje: string } | null;

/** Convierte "" (input vacío) en undefined y el resto en número. */
const aNumero = (valor: unknown) => {
  if (valor === '' || valor === null || valor === undefined) return undefined;
  const n = typeof valor === 'number' ? valor : Number(valor);
  return Number.isNaN(n) ? undefined : n;
};

/** Parámetros vacíos del tipo (los campos requeridos quedan sin valor hasta que el usuario los llene). */
const parametrosVacios = (tipo: TipoPromocion) =>
  PARAMETROS_VACIOS[tipo] as unknown as PromocionFormValues['parametros'];

function valoresIniciales(promocion: Promocion | undefined, hoy: string): PromocionFormValues {
  if (!promocion) {
    return {
      codigo: '',
      nombre: '',
      categoriaId: undefined as unknown as number,
      tipo: 'PORCENTAJE',
      parametros: { porcentaje: undefined as unknown as number, tope: undefined },
      vigenteDesde: hoy,
      vigenteHasta: '',
      activo: true,
    };
  }
  const { codigo, nombre, categoriaId, tipo, parametros, vigenteDesde, vigenteHasta, activo } =
    promocion;
  return {
    codigo,
    nombre,
    categoriaId,
    tipo,
    parametros,
    vigenteDesde,
    vigenteHasta,
    activo,
  } as PromocionFormValues;
}

export function PromocionForm({ categorias, productos, promocion, hoy }: Props) {
  const router = useRouter();
  const esEdicion = promocion !== undefined;

  // rowversion que el usuario tenía al abrir el formulario.
  const [version, setVersion] = useState(promocion?.version);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [conflicto, setConflicto] = useState<{ actual: Promocion; mios: PromocionInput } | null>(
    null,
  );
  const [sobrescribiendo, setSobrescribiendo] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    clearErrors,
    reset,
    getValues,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<PromocionFormValues, unknown, PromocionInput>({
    resolver: zodResolver(promocionInputSchema),
    defaultValues: valoresIniciales(promocion, hoy),
    mode: 'onTouched',
  });

  const tipo = watch('tipo');
  const categoriaId = watch('categoriaId');
  const productosCategoria = useMemo(
    () => productos.filter((p) => p.categoriaId === Number(categoriaId)),
    [productos, categoriaId],
  );

  // Los errores de `parametros` dependen del tipo (unión): se leen como un registro plano.
  const errParametros = errors.parametros as
    Record<string, FieldErrors[string] | undefined> | undefined;
  const msgParametro = (campo: string) => errParametros?.[campo]?.message as string | undefined;

  const guardar = async (datos: PromocionInput, versionAUsar: string | undefined) => {
    setFeedback(null);
    try {
      if (!esEdicion) {
        const creada = await apiFetch<Promocion>('/api/promociones', {
          method: 'POST',
          body: JSON.stringify(datos),
        });
        router.push(`/promociones/${creada.id}?creada=1`);
        return;
      }

      const actualizada = await apiFetch<Promocion>(`/api/promociones/${promocion.id}`, {
        method: 'PUT',
        body: JSON.stringify({ ...datos, version: versionAUsar }),
      });
      setConflicto(null);
      setVersion(actualizada.version);
      reset(valoresIniciales(actualizada, hoy));
      setFeedback({ tipo: 'ok', mensaje: 'Cambios guardados correctamente.' });
      router.refresh(); // vuelve a cargar el historial (Server Component)
    } catch (error) {
      if (error instanceof ApiError && error.code === 'CONFLICTO_CONCURRENCIA') {
        const actual = (error.details as { actual?: Promocion | null } | undefined)?.actual;
        if (actual) {
          setConflicto({ actual, mios: datos });
          return;
        }
      }
      setFeedback({
        tipo: 'error',
        mensaje: error instanceof Error ? error.message : 'No se pudo guardar la promoción.',
      });
    }
  };

  const onSubmit = handleSubmit((datos) => guardar(datos, version));

  const cambiarTipo = (nuevo: TipoPromocion) => {
    setValue('parametros', parametrosVacios(nuevo));
    clearErrors('parametros');
  };

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate aria-busy={isSubmitting}>
      {conflicto ? (
        <ConflictoPanel
          actual={conflicto.actual}
          mios={conflicto.mios}
          categorias={categorias}
          productos={productos}
          guardando={isSubmitting || sobrescribiendo}
          onUsarActual={() => {
            setVersion(conflicto.actual.version);
            reset(valoresIniciales(conflicto.actual, hoy));
            setConflicto(null);
            setFeedback({ tipo: 'ok', mensaje: 'Se cargó la versión actual de la promoción.' });
          }}
          onSobrescribir={async () => {
            // Decisión explícita del usuario: reintenta con la versión que acaba de ver.
            setSobrescribiendo(true);
            try {
              await guardar(conflicto.mios, conflicto.actual.version);
            } finally {
              setSobrescribiendo(false);
            }
          }}
        />
      ) : null}

      <div className={styles.grid}>
        <Field
          id="codigo"
          label="Código"
          required
          error={errors.codigo?.message}
          hint="Letras, números y guiones. Se guarda en mayúsculas."
        >
          <input
            {...fieldAria('codigo', errors.codigo?.message, 'hint')}
            className={styles.uppercase}
            autoComplete="off"
            maxLength={30}
            {...register('codigo')}
          />
        </Field>

        <Field id="nombre" label="Nombre" required error={errors.nombre?.message}>
          <input
            {...fieldAria('nombre', errors.nombre?.message)}
            maxLength={150}
            {...register('nombre')}
          />
        </Field>

        <Field id="categoriaId" label="Categoría" required error={errors.categoriaId?.message}>
          <select
            {...fieldAria('categoriaId', errors.categoriaId?.message)}
            {...register('categoriaId', {
              setValueAs: aNumero,
              onChange: () => {
                // El producto del 2x1 debe pertenecer a la categoría elegida.
                if (getValues('tipo') === 'DOS_POR_UNO') {
                  setValue('parametros', parametrosVacios('DOS_POR_UNO'));
                }
              },
            })}
          >
            <option value="">Selecciona…</option>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </Field>

        <Field id="tipo" label="Tipo de promoción" required error={errors.tipo?.message}>
          <select
            {...fieldAria('tipo', errors.tipo?.message)}
            {...register('tipo', {
              onChange: (event: React.ChangeEvent<HTMLSelectElement>) =>
                cambiarTipo(event.target.value as TipoPromocion),
            })}
          >
            {TIPOS_PROMOCION.map((t) => (
              <option key={t} value={t}>
                {TIPO_LABELS[t]}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <fieldset className={styles.fieldset}>
        <legend>Parámetros: {TIPO_LABELS[tipo]}</legend>
        <div className={styles.grid}>
          {tipo === 'PORCENTAJE' ? (
            <>
              <Field
                id="porcentaje"
                label="Porcentaje de descuento (%)"
                required
                hint="Entre 1 y 90."
                error={msgParametro('porcentaje')}
              >
                <input
                  {...fieldAria('porcentaje', msgParametro('porcentaje'), 'hint')}
                  type="number"
                  inputMode="decimal"
                  min={1}
                  max={90}
                  step="0.01"
                  {...register('parametros.porcentaje', { setValueAs: aNumero })}
                />
              </Field>
              <Field
                id="tope"
                label="Tope de descuento ($)"
                hint="Opcional. Descuento máximo por compra."
                error={msgParametro('tope')}
              >
                <input
                  {...fieldAria('tope', msgParametro('tope'), 'hint')}
                  type="number"
                  inputMode="decimal"
                  min={0.01}
                  step="0.01"
                  {...register('parametros.tope', { setValueAs: aNumero })}
                />
              </Field>
            </>
          ) : null}

          {tipo === 'MONTO_FIJO' ? (
            <>
              <Field
                id="monto"
                label="Monto de descuento ($)"
                required
                error={msgParametro('monto')}
              >
                <input
                  {...fieldAria('monto', msgParametro('monto'))}
                  type="number"
                  inputMode="decimal"
                  min={0.01}
                  step="0.01"
                  {...register('parametros.monto', { setValueAs: aNumero })}
                />
              </Field>
              <Field
                id="compraMinima"
                label="Compra mínima ($)"
                required
                error={msgParametro('compraMinima')}
              >
                <input
                  {...fieldAria('compraMinima', msgParametro('compraMinima'))}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.01"
                  {...register('parametros.compraMinima', { setValueAs: aNumero })}
                />
              </Field>
            </>
          ) : null}

          {tipo === 'DOS_POR_UNO' ? (
            <Field
              id="productoId"
              label="Producto"
              required
              hint={categoriaId ? undefined : 'Primero elige la categoría.'}
              error={msgParametro('productoId')}
            >
              <select
                {...fieldAria(
                  'productoId',
                  msgParametro('productoId'),
                  categoriaId ? undefined : 'hint',
                )}
                disabled={!categoriaId}
                {...register('parametros.productoId', { setValueAs: aNumero })}
              >
                <option value="">Selecciona…</option>
                {productosCategoria.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre} ({p.sku})
                  </option>
                ))}
              </select>
            </Field>
          ) : null}

          {tipo === 'PRECIO_ESPECIAL' ? (
            <Field id="precio" label="Precio especial ($)" required error={msgParametro('precio')}>
              <input
                {...fieldAria('precio', msgParametro('precio'))}
                type="number"
                inputMode="decimal"
                min={0.01}
                step="0.01"
                {...register('parametros.precio', { setValueAs: aNumero })}
              />
            </Field>
          ) : null}
        </div>
      </fieldset>

      <div className={styles.grid}>
        <Field
          id="vigenteDesde"
          label="Vigente desde"
          required
          error={errors.vigenteDesde?.message}
        >
          <input
            {...fieldAria('vigenteDesde', errors.vigenteDesde?.message)}
            type="date"
            {...register('vigenteDesde', { deps: ['vigenteHasta'] })}
          />
        </Field>
        <Field
          id="vigenteHasta"
          label="Vigente hasta"
          required
          error={errors.vigenteHasta?.message}
          hint="No puede ser anterior a la fecha de inicio."
        >
          <input
            {...fieldAria('vigenteHasta', errors.vigenteHasta?.message, 'hint')}
            type="date"
            {...register('vigenteHasta')}
          />
        </Field>
        <div className={styles.checkbox}>
          <input id="activo" type="checkbox" {...register('activo')} />
          <label htmlFor="activo">Promoción activa</label>
        </div>
      </div>

      <div className={styles.feedback} aria-live="polite">
        {feedback?.tipo === 'ok' ? <p className={styles.ok}>{feedback.mensaje}</p> : null}
      </div>
      {feedback?.tipo === 'error' ? (
        <p className={styles.errorBox} role="alert">
          {feedback.mensaje}
        </p>
      ) : null}

      <div className={styles.actions}>
        <Button type="submit" loading={isSubmitting} disabled={esEdicion && !isDirty}>
          {esEdicion ? 'Guardar cambios' : 'Crear promoción'}
        </Button>
        <Link href="/promociones">Volver al listado</Link>
      </div>
    </form>
  );
}
