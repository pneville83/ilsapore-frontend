import React, { useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import PuntosEmision from './PuntosEmision';

function ConfiguracionFacturacion() {
    const [config, setConfig] = useState(null);
    const [cert, setCert] = useState(null);
    const [secuenciales, setSecuenciales] = useState([]);
    const [mensaje, setMensaje] = useState('');
    const [esError, setEsError] = useState(false);
    const [procesando, setProcesando] = useState(null);
    const [archivo, setArchivo] = useState(null);
    const [password, setPassword] = useState('');
    const [nuevoSec, setNuevoSec] = useState('');

    const cargar = useCallback(async () => {
        setProcesando({ titulo: 'Cargando configuración...', detalle: '' });
        try {
            const [cfg, crt, sec] = await Promise.all([
                api.getConfigFacturacion(),
                api.getCertificadoConfig(),
                api.getSecuenciales(),
            ]);
            setConfig(cfg.data);
            setCert(crt.data);
            setSecuenciales(sec.data);
            setMensaje('');
        } catch (e) {
            setMensaje(e.response?.data?.detail || 'No se pudo cargar la configuración.');
            setEsError(true);
        } finally {
            setProcesando(null);
        }
    }, []);

    useEffect(() => { cargar(); }, [cargar]);

    const guardarConfig = async (e) => {
        e.preventDefault();
        setProcesando({ titulo: 'Guardando...', detalle: 'Datos del emisor' });
        try {
            await api.actualizarConfigFacturacion({
                ruc: config.ruc,
                razon_social: config.razon_social,
                nombre_comercial: config.nombre_comercial,
                direccion: config.direccion,
                estab: config.estab,
                pto_emi: config.pto_emi,
                regimen: config.regimen,
                obligado_contab: !!config.obligado_contab,
                iva_tarifa: parseFloat(config.iva_tarifa),
            });
            setMensaje('Datos del emisor actualizados.');
            setEsError(false);
        } catch (err) {
            setMensaje(err.response?.data?.detail || 'Error al guardar.');
            setEsError(true);
        } finally {
            setProcesando(null);
        }
    };

    const cambiarAmbiente = async (nuevo) => {
        if (nuevo === config.ambiente) return;

        const texto = nuevo === '2'
            ? 'Vas a pasar a PRODUCCIÓN.\n\nA partir de ahora las facturas tendrán validez tributaria y consumirán secuenciales reales.\n\n¿Continuar?'
            : 'Vas a volver a PRUEBAS.\n\nLas facturas que emitas no tendrán validez tributaria.\n\n¿Continuar?';
        if (!window.confirm(texto)) return;

        setProcesando({ titulo: 'Cambiando ambiente...', detalle: '' });
        try {
            await api.actualizarConfigFacturacion({ ambiente: nuevo });
            setConfig({ ...config, ambiente: nuevo });
            setMensaje(nuevo === '2' ? 'Ambiente cambiado a PRODUCCIÓN.' : 'Ambiente cambiado a PRUEBAS.');
            setEsError(false);
        } catch (err) {
            setMensaje(err.response?.data?.detail || 'No se pudo cambiar el ambiente.');
            setEsError(true);
        } finally {
            setProcesando(null);
        }
    };

    const leerArchivo = (e) => {
        const file = e.target.files[0];
        if (!file) return setArchivo(null);

        const reader = new FileReader();
        reader.onload = () => {
            const base64 = String(reader.result).split(',')[1];
            setArchivo({ nombre: file.name, base64 });
        };
        reader.readAsDataURL(file);
    };

    const subirFirma = async (e) => {
        e.preventDefault();
        if (!archivo || !password) {
            setMensaje('Selecciona el archivo .p12 y escribe su contraseña.');
            setEsError(true);
            return;
        }
        setProcesando({ titulo: 'Validando y cifrando el certificado...', detalle: archivo.nombre });
        try {
            const r = await api.subirCertificado({
                nombre_archivo: archivo.nombre,
                p12_base64: archivo.base64,
                password,
            });
            setMensaje(r.data.mensaje);
            setEsError(false);
            setArchivo(null);
            setPassword('');
            await cargar();
        } catch (err) {
            setMensaje(err.response?.data?.detail || 'No se pudo subir el certificado.');
            setEsError(true);
        } finally {
            setProcesando(null);
        }
    };

    const fijarSecuencial = async (sec) => {
        const valor = parseInt(nuevoSec, 10);
        if (isNaN(valor) || valor < 0) {
            setMensaje('Escribe un número válido.');
            setEsError(true);
            return;
        }
        const ok = window.confirm(
            `Vas a fijar el último secuencial de "${sec.tipo_doc}" en ${valor}.\n\n` +
            `El próximo comprobante será ${String(valor + 1).padStart(9, '0')}.\n\n` +
            `Si pones un número menor al actual podrías repetir secuenciales y el SRI rechazará.\n\n¿Continuar?`
        );
        if (!ok) return;

        setProcesando({ titulo: 'Actualizando secuencial...', detalle: '' });
        try {
            const r = await api.fijarSecuencial({
                ubicacion_id: sec.ubicacion_id,
                tipo_doc: sec.tipo_doc,
                ultimo_numero: valor,
            });
            setMensaje(`Secuencial fijado. El próximo será ${String(r.data.siguiente).padStart(9, '0')}.`);
            setEsError(false);
            setNuevoSec('');
            await cargar();
        } catch (err) {
            setMensaje(err.response?.data?.detail || 'No se pudo fijar el secuencial.');
            setEsError(true);
        } finally {
            setProcesando(null);
        }
    };

    if (!config) {
        return (
            <div className="ui-page">
                <div className="ui-inline-loading">
                    <div className="ui-spinner" />
                    <span>Cargando configuración...</span>
                </div>
            </div>
        );
    }

    const enProduccion = config.ambiente === '2';

    return (
        <div className="ui-page">
            <header className="ui-page-header">
                <div>
                    <h1>Configuración de facturación</h1>
                    <p>Emisor, ambiente, firma electrónica y secuenciales.</p>
                </div>
            </header>

            <section className="ui-section">
                <div className="ui-section-head">
                    <div>
                        <h2>Ambiente del SRI</h2>
                        <p>Pruebas no tiene validez tributaria; producción sí.</p>
                    </div>
                    <span className={`ui-badge ${enProduccion ? 'is-danger' : 'is-warning'}`}>
                        {enProduccion ? 'PRODUCCIÓN' : 'PRUEBAS'}
                    </span>
                </div>
                <div className="ui-section-body">
                    <p className={enProduccion ? 'ui-msg is-error' : 'ui-msg'}>
                        {enProduccion
                            ? 'Estás en PRODUCCIÓN: cada factura que emitas tiene validez legal y consume un secuencial real.'
                            : 'Estás en PRUEBAS: puedes facturar libremente, nada de esto tiene validez tributaria.'}
                    </p>
                    <div className="ui-row" style={{ marginTop: 12 }}>
                        <button
                            className="ui-btn ui-btn-secondary"
                            onClick={() => cambiarAmbiente('1')}
                            disabled={procesando || !enProduccion}
                        >
                            Usar PRUEBAS
                        </button>
                        <button
                            className="ui-btn ui-btn-danger"
                            onClick={() => cambiarAmbiente('2')}
                            disabled={procesando || enProduccion}
                        >
                            Pasar a PRODUCCIÓN
                        </button>
                    </div>
                </div>
            </section>

            <div className="ui-grid ui-grid-2">
                <section className="ui-section">
                    <div className="ui-section-head">
                        <div>
                            <h2>Datos del emisor</h2>
                            <p>Deben coincidir con el RUC y el certificado.</p>
                        </div>
                    </div>
                    <div className="ui-section-body">
                        <form className="ui-form" onSubmit={guardarConfig}>
                            <div className="ui-field">
                                <label>RUC</label>
                                <input className="ui-input" value={config.ruc || ''}
                                    onChange={(e) => setConfig({ ...config, ruc: e.target.value })} />
                            </div>
                            <div className="ui-field">
                                <label>Razón social</label>
                                <input className="ui-input" value={config.razon_social || ''}
                                    onChange={(e) => setConfig({ ...config, razon_social: e.target.value })} />
                            </div>
                            <div className="ui-field">
                                <label>Nombre comercial</label>
                                <input className="ui-input" value={config.nombre_comercial || ''}
                                    onChange={(e) => setConfig({ ...config, nombre_comercial: e.target.value })} />
                            </div>
                            <div className="ui-field">
                                <label>Dirección</label>
                                <input className="ui-input" value={config.direccion || ''}
                                    onChange={(e) => setConfig({ ...config, direccion: e.target.value })} />
                            </div>
                            <div className="ui-grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                                <div className="ui-field">
                                    <label>Establecimiento</label>
                                    <input className="ui-input" value={config.estab || ''}
                                        onChange={(e) => setConfig({ ...config, estab: e.target.value })} />
                                </div>
                                <div className="ui-field">
                                    <label>Punto de emisión</label>
                                    <input className="ui-input" value={config.pto_emi || ''}
                                        onChange={(e) => setConfig({ ...config, pto_emi: e.target.value })} />
                                </div>
                            </div>
                            <div className="ui-grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                                <div className="ui-field">
                                    <label>Régimen</label>
                                    <select className="ui-select" value={config.regimen || 'general'}
                                        onChange={(e) => setConfig({ ...config, regimen: e.target.value })}>
                                        <option value="general">General</option>
                                        <option value="rimpe_emprendedor">RIMPE Emprendedor</option>
                                        <option value="rimpe_negocio_popular">RIMPE Negocio Popular</option>
                                    </select>
                                </div>
                                <div className="ui-field">
                                    <label>IVA (%)</label>
                                    <input className="ui-input" type="number" step="0.01"
                                        value={config.iva_tarifa || 15}
                                        onChange={(e) => setConfig({ ...config, iva_tarifa: e.target.value })} />
                                </div>
                            </div>
                            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.9rem' }}>
                                <input type="checkbox" checked={!!config.obligado_contab}
                                    onChange={(e) => setConfig({ ...config, obligado_contab: e.target.checked })} />
                                Obligado a llevar contabilidad
                            </label>
                            <button type="submit" className="ui-btn ui-btn-primary ui-btn-block" disabled={!!procesando}>
                                Guardar datos del emisor
                            </button>
                        </form>
                    </div>
                </section>

                <section className="ui-section">
                    <div className="ui-section-head">
                        <div>
                            <h2>Firma electrónica</h2>
                            <p>Se guarda cifrada; nunca se muestra.</p>
                        </div>
                        <span className={`ui-badge ${cert?.activo ? (cert.por_vencer ? 'is-warning' : 'is-success') : 'is-danger'}`}>
                            {cert?.activo ? 'Activa' : 'Sin certificado'}
                        </span>
                    </div>
                    <div className="ui-section-body">
                        {cert?.activo ? (
                            <div className="ui-grid ui-grid-kpi" style={{ marginBottom: 16 }}>
                                <div className="ui-kpi">
                                    <span className="ui-kpi-label">Archivo</span>
                                    <span className="ui-kpi-value" style={{ fontSize: '0.95rem' }}>{cert.nombre_archivo}</span>
                                </div>
                                <div className="ui-kpi">
                                    <span className="ui-kpi-label">Vence</span>
                                    <span className="ui-kpi-value" style={{ fontSize: '0.95rem' }}>{cert.fecha_vencimiento}</span>
                                    <span className="ui-kpi-hint">{cert.dias_restantes} días</span>
                                </div>
                            </div>
                        ) : (
                            <p className="ui-msg is-error">No hay certificado cargado. No se puede facturar.</p>
                        )}

                        {cert?.por_vencer && (
                            <p className="ui-msg is-error">El certificado vence en {cert.dias_restantes} días. Renueva y súbelo.</p>
                        )}

                        <hr className="ui-divider" />

                        <form className="ui-form" onSubmit={subirFirma}>
                            <div className="ui-field">
                                <label>Archivo .p12</label>
                                <input type="file" accept=".p12,.pfx" onChange={leerArchivo} />
                                {archivo && <span className="ui-help">{archivo.nombre}</span>}
                            </div>
                            <div className="ui-field">
                                <label>Contraseña del certificado</label>
                                <input className="ui-input" type="password" value={password}
                                    onChange={(e) => setPassword(e.target.value)} />
                            </div>
                            <button type="submit" className="ui-btn ui-btn-primary ui-btn-block" disabled={!!procesando}>
                                {cert?.activo ? 'Reemplazar certificado' : 'Subir certificado'}
                            </button>
                        </form>
                    </div>
                </section>
            </div>

             <PuntosEmision />

            <section className="ui-section">
                <div className="ui-section-head">
                    <div>
                        <h2>Secuenciales</h2>
                        <p>Al pasar a producción, fija aquí el último número de tu facturador actual.</p>
                    </div>
                </div>
                <div className="ui-table-wrap">
                    <table className="ui-table">
                        <thead>
                            <tr>
                                <th>Sede</th>
                                <th>Tipo</th>
                                <th className="is-right">Último usado</th>
                                <th className="is-right">Próximo</th>
                                <th>Fijar último en</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody>
                            {secuenciales.map(s => (
                                <tr key={`${s.ubicacion_id}-${s.tipo_doc}`}>
                                    <td>{s.ubicacion || s.ubicacion_id}</td>
                                    <td>{s.tipo_doc === '01' ? 'Factura' : s.tipo_doc === '04' ? 'Nota de crédito' : s.tipo_doc}</td>
                                    <td className="is-right is-mono">{s.ultimo_numero}</td>
                                    <td className="is-right is-mono">{String(s.siguiente).padStart(9, '0')}</td>
                                    <td>
                                        <input
                                            className="ui-input"
                                            type="number"
                                            placeholder={String(s.ultimo_numero)}
                                            value={nuevoSec}
                                            onChange={(e) => setNuevoSec(e.target.value)}
                                            style={{ maxWidth: 160 }}
                                        />
                                    </td>
                                    <td>
                                        <button className="ui-btn ui-btn-secondary ui-btn-sm"
                                            onClick={() => fijarSecuencial(s)} disabled={!!procesando || !nuevoSec}>
                                            Fijar
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>

            {mensaje && (
                <p className={`ui-msg ${esError ? 'is-error' : 'is-ok'}`}>{mensaje}</p>
            )}

            {procesando && (
                <div className="ui-overlay">
                    <div className="ui-overlay-box">
                        <div className="ui-spinner lg" />
                        <div className="ui-overlay-text">
                            <strong>{procesando.titulo}</strong>
                            {procesando.detalle && <span>{procesando.detalle}</span>}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default ConfiguracionFacturacion;