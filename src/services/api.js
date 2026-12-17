// frontend/src/services/api.js
import axios from 'axios';
import { getLocationFilter } from '../utils/sessionUtils';

const FASTAPI_BASE = process.env.REACT_APP_FASTAPI_URL || 'http://localhost:8000';
const LEGACY_BASE = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? 'http://localhost:4000/api'
    : 'https://ilsapore-pos-backend.onrender.com/api';

const apiFast = axios.create({ baseURL: `${FASTAPI_BASE}/api` });
const apiLegacy = axios.create({ baseURL: LEGACY_BASE });

const leerUsuario = () => {
    try { return JSON.parse(localStorage.getItem('userInfo')); } catch (e) { return null; }
};

const enriquecer = (tokenKey) => (config) => {
    const token = localStorage.getItem(tokenKey);
    if (token) config.headers['Authorization'] = `Bearer ${token}`;

    const userInfo = leerUsuario();
    if (userInfo && userInfo.rol === 'superadmin' && config.method === 'get') {
        const filtro = getLocationFilter();
        const yaTieneUbicacion = config.params && config.params.ubicacion_id !== undefined;
        if (filtro && !yaTieneUbicacion) {
            config.params = { ...config.params, ubicacion_id: filtro };
        }
    }
    return config;
};

apiFast.interceptors.request.use(enriquecer('fastToken'));
apiLegacy.interceptors.request.use(enriquecer('authToken'));

const api = {
    login: async (username, password) => {
        const fast = await axios.post(`${FASTAPI_BASE}/login`, { username, password });
        let legado = {};
        try {
            const r = await axios.post(`${LEGACY_BASE}/login`, { username, password });
            legado = r.data;
        } catch (e) {
            console.warn('Login legacy falló; algunas pantallas antiguas no cargarán.', e.message);
        }
        return {
            fastToken: fast.data.token,
            token: legado.token || null,
            user: {
                id: fast.data.id,
                username: fast.data.username,
                rol: fast.data.rol,
                ubicacion_id: fast.data.ubicacion_id,
            },
        };
    },

    // Productos (FastAPI)
    getProductosDisponibles: (ubicacionId) => apiFast.get('/productos/disponibles', {
        params: ubicacionId ? { ubicacion_id: parseInt(ubicacionId, 10) } : {},
    }),
    getProductosTodos: (ubicacionId) => apiFast.get('/productos/todos', {
        params: ubicacionId ? { ubicacion_id: parseInt(ubicacionId, 10) } : {},
    }),
    crearProducto: (productoData, ubicacionId) => apiFast.post('/productos', {
        ...productoData,
        ubicacion_id: parseInt(ubicacionId, 10),
    }),
    actualizarProducto: (id, productoData, ubicacionId) => apiFast.put(`/productos/${id}`, {
        ...productoData,
        ubicacion_id: parseInt(ubicacionId, 10),
    }),

    // Ubicaciones
    getUbicaciones: () => apiFast.get('/ubicaciones'),

    // Pedidos
    crearPedido: (pedidoData) => {
        const userInfo = leerUsuario();
        const filtro = getLocationFilter();
        const data = { ...pedidoData };
        if (userInfo && userInfo.rol === 'superadmin' && filtro) {
            data.ubicacion_id = parseInt(filtro, 10);
        }
        return apiFast.post('/pedidos', data);
    },
    getPedidosActivos: () => apiLegacy.get('/pedidos/activos'),
    actualizarEstadoPedido: (id, nuevoEstado) => apiLegacy.patch(`/pedidos/${id}/estado`, { estado: nuevoEstado }),

    // Finanzas (FastAPI)
    crearGasto: (gastoData) => apiFast.post('/gastos', gastoData),
    getResumenDia: (filtros) => apiFast.get('/reportes/resumen', { params: filtros }),
    getSaldosCaja: () => apiFast.get('/caja/saldos'),
    crearCompra: (data) => apiFast.post('/compras', data),
    crearLiquidacion: (data) => apiFast.post('/liquidaciones', data),
    crearAporteCaja: (data) => apiFast.post('/caja/aportes', data),
    getMovimientos: (params) => apiFast.get('/movimientos', { params }),
    getReportePeriodo: (params) => apiFast.get('/reportes/periodo', { params }),

    // Finanzas legacy (edición/eliminación/historial viejo si algo lo usa)
    getSaldos: () => apiLegacy.get('/finanzas/saldos'),
    getHistorialTransacciones: (filtros) => apiLegacy.get('/finanzas/historial', { params: filtros }),
    crearTransaccion: (transaccionData) => apiLegacy.post('/finanzas/transaccion', transaccionData),
    actualizarTransaccion: (id, transaccionData) => apiLegacy.put(`/finanzas/transaccion/${id}`, transaccionData),
    eliminarTransaccion: (id) => apiLegacy.delete(`/finanzas/transaccion/${id}`),
    getReporteCierreCaja: (fecha_inicio, fecha_fin) => apiLegacy.get('/reportes/cierre-caja', { params: { fecha_inicio, fecha_fin } }),
    getReporteProductosVendidos: (fecha_inicio, fecha_fin) => apiLegacy.get('/reportes/productos-vendidos', { params: { fecha_inicio, fecha_fin } }),
    getReporteDirecciones: (fecha_inicio, fecha_fin) => apiLegacy.get('/reportes/direcciones', { params: { fecha_inicio, fecha_fin } }),

    // Facturación (FastAPI)
    getFacturasPendientes: (params) => apiFast.get('/facturas/pendientes', { params }),
    emitirFactura: (pedidoId, data) => apiFast.post(`/facturas/${pedidoId}/emitir`, data),
    facturarLote: (data) => apiFast.post('/facturas/lote', data),
    getFacturas: (params) => apiFast.get('/facturas', { params }),
    getConfigFacturacion: () => apiFast.get('/config/facturacion'),
    actualizarConfigFacturacion: (data) => apiFast.put('/config/facturacion', data),
    getCertificadoConfig: () => apiFast.get('/config/certificado'),
    subirCertificado: (data) => apiFast.post('/config/certificado', data),
    getSecuenciales: () => apiFast.get('/config/secuenciales'),
    fijarSecuencial: (data) => apiFast.put('/config/secuenciales', data),
    getPuntosEmision: () => apiFast.get('/config/puntos-emision'),
    crearPuntoEmision: (data) => apiFast.post('/config/puntos-emision', data),
    actualizarPuntoEmision: (id, data) => apiFast.put(`/config/puntos-emision/${id}`, data),
    desactivarPuntoEmision: (id) => apiFast.delete(`/config/puntos-emision/${id}`),
};

export default api;