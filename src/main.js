
import { pointOnFeature } from '@turf/point-on-feature'
import './style.css'
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'

const persianNumber = (value) =>
  String(value).replace(/\d/g, digit => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)])

document.querySelector('#app').innerHTML = `
  <header class="header">
    <div class="brand">
      <span class="brand-icon">ن</span>
      <div>
        <h1>نقشه تجمعات تهران</h1>
        <p>سامانه نمایش اطلاعات مناطق شهرداری تهران</p>
      </div>
    </div>
    <div class="header-actions">
      <span class="status">دسترسی مشاهده</span>
    </div>
  </header>

  <main class="container">
    <section class="welcome">
      <h2>نقشه مناطق تهران</h2>
      <p>برای مشاهده اطلاعات ثبت‌شده هر منطقه، روی آن کلیک کنید.</p>
    </section>

    <section class="dashboard">
      <div class="map-panel">
        <h3>۲۲ منطقه شهرداری تهران</h3>
        <div id="map"></div>
      </div>
      <aside class="info-panel" id="info">
        <div class="empty-icon">⌖</div>
        <h3>منطقه‌ای انتخاب نشده است</h3>
        <p>برای مشاهده اطلاعات، روی یکی از مناطق کلیک کنید.</p>
      </aside>
    </section>
  </main>
  <footer>نقشه تجمعات تهران</footer>
`

const infoPanel = document.querySelector('#info')
let districtData = { districts: {} }

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  })[character])
}

function renderDistrictInfo(area) {
  const name = `منطقه ${persianNumber(area)} تهران`
  const details = districtData.districts?.[String(area)] || {}
  const entries = Array.isArray(details.entries) ? details.entries : []
  const summary = details.summary || 'هنوز اطلاعاتی برای این منطقه ثبت نشده است.'

  infoPanel.innerHTML = `
    <div class="selected-number">${persianNumber(area)}</div>
    <h3>${name}</h3>
    <p class="district-summary">${escapeHtml(summary)}</p>
    <div class="district-data-heading">
      <strong>اطلاعات ثبت‌شده</strong>
      <span>${persianNumber(entries.length)} مورد</span>
    </div>
    ${entries.length ? `
      <div class="district-entry-list">
        ${entries.map(entry => `
          <article class="district-entry">
            <h4>${escapeHtml(entry.title || 'بدون عنوان')}</h4>
            ${entry.date ? `<p><strong>تاریخ:</strong> ${escapeHtml(entry.date)}</p>` : ''}
            ${entry.description ? `<p>${escapeHtml(entry.description)}</p>` : ''}
          </article>
        `).join('')}
      </div>
    ` : '<p class="no-district-data">موردی برای نمایش وجود ندارد.</p>'}
  `
}

// دریافت اطلاعات مناطق
fetch(`${import.meta.env.BASE_URL}data/districts.json`)
  .then(response => {
    if (!response.ok) throw new Error('فایل اطلاعات مناطق پیدا نشد')
    return response.json()
  })
  .then(data => {
    districtData = data
  })
  .catch(error => {
    console.error('خطا در دریافت اطلاعات مناطق:', error)
  })

// ایجاد نقشه
const map = L.map('map', { scrollWheelZoom: false })

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '&copy; OpenStreetMap contributors'
}).addTo(map)

let selectedLayer = null
let districtsLayer = null

// دریافت فایل نقشه مناطق تهران
fetch(`${import.meta.env.BASE_URL}tehran-areas-22-polygon.geojson`)
  .then(response => {
    if (!response.ok) throw new Error('فایل نقشه پیدا نشد')
    return response.json()
  })
  .then(data => {
    districtsLayer = L.geoJSON(data, {
      style: {
        color: '#ffffff',
        weight: 2,
        fillColor: '#16806b',
        fillOpacity: 0.65
      },

      onEachFeature: (feature, layer) => {
        const area = Number(feature.properties.area)
        const name = `منطقه ${persianNumber(area)} تهران`

        const centerPoint = pointOnFeature(feature)
        const [lng, lat] = centerPoint.geometry.coordinates

        const labelOffset = area === 20
          ? L.point(12, 0)
          : L.point(0, 0)

        layer.bindTooltip(persianNumber(area), {
          permanent: true,
          direction: 'center',
          className: `district-label district-label-${area}`,
          opacity: 1,
          offset: labelOffset
        })

        layer.openTooltip([lat, lng])
        layer.bindPopup(name)

        layer.on('click', () => {
          if (selectedLayer && selectedLayer !== layer) {
            districtsLayer.resetStyle(selectedLayer)
          }

          if (selectedLayer === layer) {
            districtsLayer.resetStyle(layer)
            selectedLayer = null

            infoPanel.innerHTML = `
              <div class="empty-icon">⌖</div>
              <h3>منطقه‌ای انتخاب نشده است</h3>
              <p>برای مشاهده اطلاعات، روی یکی از مناطق کلیک کنید.</p>
            `

            return
          }

          selectedLayer = layer

          layer.setStyle({
            color: '#d8b66a',
            weight: 4,
            fillColor: '#d8b66a',
            fillOpacity: 0.85
          })

          renderDistrictInfo(area)

          infoPanel.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
          })
        })
      }
    }).addTo(map)

    map.fitBounds(districtsLayer.getBounds(), {
      padding: [20, 20]
    })
  })
  .catch(error => {
    console.error('خطا در بارگذاری نقشه:', error)

    document.querySelector('#map').innerHTML =
      'خطا در بارگذاری نقشه. فایل GeoJSON را بررسی کنید.'
  })
