// Global variable to hold the Leaflet map instance
let currentLeafletMapInstance = null;

// ⭐ IMPORTANT: REPLACE THIS WITH YOUR REAL MAPBOX PUBLIC ACCESS TOKEN
// This token is required for the professional tile layers.
// Get one for free at https://account.mapbox.com/access-tokens/
const MAPBOX_ACCESS_TOKEN = 'pk.eyJ1IjoiamVraW5nczEyMyIsImEiOiJjbWhmNGFqNzMwMGc1MmtzNjQ0eDc3dzliIn0.jE7zg8hDY2Fuj5iNOBSM1w'; 

document.addEventListener('DOMContentLoaded', () => {

    // --- Responsive Navigation Toggle (Unchanged) ---
    const navToggle = document.getElementById('navToggle');
    const mainNav = document.getElementById('mainNav');

    if (navToggle && mainNav) {
        navToggle.addEventListener('click', () => {
            mainNav.classList.toggle('active');
            navToggle.classList.toggle('open');
            document.body.classList.toggle('no-scroll');
        });

        mainNav.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', () => {
                if (mainNav.classList.contains('active') && window.innerWidth <= 768) {
                    mainNav.classList.remove('active');
                    navToggle.classList.remove('open');
                    document.body.classList.remove('no-scroll');
                }
            });
        });

        window.addEventListener('resize', () => {
            if (window.innerWidth > 768 && mainNav.classList.contains('active')) {
                mainNav.classList.remove('active');
                navToggle.classList.remove('open');
                document.body.classList.remove('no-scroll');
            }
        });
    }

    // --- Hero Slider Functionality (Unchanged) ---
    const slider = document.getElementById('heroSlider');
    if (slider) {
        const slides = slider.querySelectorAll('.slide');
        const dotsContainer = document.querySelector('.slider-nav-dots');
        let currentSlide = 0;
        let slideInterval;
        const slideDuration = 5000;

        if (dotsContainer) {
            slides.forEach((_, index) => {
                const dot = document.createElement('div');
                dot.classList.add('dot');
                if (index === 0) dot.classList.add('active');
                dot.addEventListener('click', () => {
                    showSlide(index);
                    resetInterval();
                });
                dotsContainer.appendChild(dot);
            });
        }

        const dots = dotsContainer ? dotsContainer.querySelectorAll('.dot') : [];
        const totalSlides = slides.length;

        function showSlide(index) {
            if (index < 0 || index >= totalSlides) return;
            
            slides.forEach((slide, i) => {
                slide.classList.remove('active-slide');
                if (dots[i]) dots[i].classList.remove('active');
            });
            slides[index].classList.add('active-slide');
            if (dots[index]) dots[index].classList.add('active');
            currentSlide = index;
        }

        function nextSlide() {
            currentSlide = (currentSlide + 1) % totalSlides;
            showSlide(currentSlide);
        }

        function startSlider() {
            slideInterval = setInterval(nextSlide, slideDuration);
        }

        function resetInterval() {
            clearInterval(slideInterval);
            startSlider();
        }

        showSlide(currentSlide);
        startSlider();
    }

    // --- Tracking Form Submission (for track.html) ---
    const trackingForm = document.getElementById('trackingForm');
    const trackingNumberInput = document.getElementById('trackingNumber');
    const trackingResultsDiv = document.getElementById('trackingResults');

    // Use a relative path or your domain for API in production
    const API_BASE_URL = 'https://blue-peak-logistics.onrender.com/api'; 
    // Use relative path for flexibility

    if (trackingForm && trackingNumberInput && trackingResultsDiv) {
        trackingForm.addEventListener('submit', async (event) => {
            event.preventDefault();

            const trackingNumber = trackingNumberInput.value.trim();

            if (trackingNumber) {
                trackingResultsDiv.innerHTML = '<div class="loading-state"><i class="fas fa-spinner fa-spin"></i><p>Fetching tracking details...</p></div>';

                try {
                    // Add timeout to prevent hanging
                    const controller = new AbortController();
                    
                    // Client timeout set to 15 seconds (15000ms) 
                    const timeoutId = setTimeout(() => controller.abort(), 15000); 

                    const response = await fetch(`${API_BASE_URL}/track/${trackingNumber}`, {
                        signal: controller.signal
                    });

                    clearTimeout(timeoutId);

                    if (response.status === 404) {
                        // Throw specific error for 404
                        throw new Error('No shipment found with that tracking ID. Please double-check the number.');
                    }
                    
                    if (!response.ok) {
                        const errorData = await response.json();
                        throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
                    }

                    const shipment = await response.json();
                    displayActualTrackingResults(shipment);

                } catch (error) {
                    console.error('Error fetching tracking data:', error);
                    let displayMessage = 'Please try again or contact support if the issue persists.';

                    if (error.name === 'AbortError') {
                        displayMessage = 'The request timed out. The server is taking too long to respond. Please try again in a moment.';
                        trackingResultsDiv.innerHTML = `
                            <div class="error-state">
                                <i class="fas fa-clock"></i>
                                <h3>Request Timeout</h3>
                                <p>${displayMessage}</p>
                            </div>`;
                    } else {
                        if (error.message.includes('No shipment found')) {
                            displayMessage = 'No shipment found with that tracking number. Please check the number and try again.';
                        }
                        trackingResultsDiv.innerHTML = `
                            <div class="error-state">
                                <i class="fas fa-exclamation-triangle"></i>
                                <h3>Unable to Load Tracking</h3>
                                <p>${displayMessage}</p>
                            </div>`;
                    }
                }

            } else {
                trackingResultsDiv.innerHTML = '<div class="error-state"><i class="fas fa-exclamation-circle"></i><p>Please enter a tracking number to proceed.</p></div>';
            }
        });
    }

    // --- ENHANCED: Function to display tracking results with next-level map ---
    function displayActualTrackingResults(shipment) {
        if (!shipment || typeof shipment !== 'object') {
            trackingResultsDiv.innerHTML = '<div class="error-state"><i class="fas fa-exclamation-circle"></i><h3>Unable to load tracking details</h3><p>Please try again or contact support.</p></div>';
            return;
        }

        // Get user's timezone and locale
        const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const userLocale = navigator.language || 'en-US';

        let statusClass = '';
        let statusIcon = '';
        let statusColor = '';
        
        switch (shipment.status) {
            case 'Delivered':
                statusClass = 'status-delivered';
                statusIcon = 'fa-check-circle';
                statusColor = '#28a745'; // Green
                break;
            case 'In Transit':
                statusClass = 'status-in-transit';
                statusIcon = 'fa-truck-moving';
                statusColor = '#007bff'; // Blue
                break;
            case 'Pending Pickup':
            case 'Pending':
                statusClass = 'status-pending';
                statusIcon = 'fa-box-open';
                statusColor = '#6c757d'; // Gray
                break;
            case 'On Hold':
                statusClass = 'status-on-hold';
                statusIcon = 'fa-pause-circle';
                statusColor = '#ffc107'; // Yellow
                break;
            case 'Exception':
                statusClass = 'status-exception';
                statusIcon = 'fa-exclamation-triangle';
                statusColor = '#dc3545'; // Red
                break;
            case 'Out for Delivery':
                statusClass = 'status-out-for-delivery';
                statusIcon = 'fa-shipping-fast';
                statusColor = '#17a2b8'; // Cyan
                break;
            default:
                statusClass = 'status-unknown';
                statusIcon = 'fa-info-circle';
                statusColor = '#6c757d';
        }

        // --- LOCAL TIME Helper functions (Unchanged) ---
        const formatDisplayDateLocal = (dateString) => {
            if (!dateString) return 'Not available';
            try {
                const date = new Date(dateString);
                return date.toLocaleDateString(userLocale, { 
                    year: 'numeric', 
                    month: 'short', 
                    day: 'numeric',
                    timeZone: userTimezone
                });
            } catch (e) {
                return 'Not available';
            }
        };

        const formatDisplayDateTimeLocal = (dateString) => {
            if (!dateString) return 'Not available';
            try {
                const date = new Date(dateString);
                return date.toLocaleString(userLocale, { 
                    year: 'numeric', 
                    month: 'short', 
                    day: 'numeric',
                    hour: '2-digit', 
                    minute: '2-digit',
                    timeZone: userTimezone,
                    timeZoneName: 'short'
                });
            } catch (e) {
                return 'Not available';
            }
        };

        const getValue = (value, placeholder = 'Not provided') => {
            return (value === null || value === undefined || (typeof value === 'string' && value.trim() === '')) ? 
                placeholder : value;
        };

        // --- FIXED: Use correct property names from backend ---
        const trackingId = shipment.tracking_id || shipment.trackingId;
        const currentLocation = shipment.current_location || shipment.currentLocation;
        const originLocation = shipment.origin_location || shipment.originLocation;
        const destinationLocation = shipment.destination_location || shipment.destinationLocation;
        const packageType = shipment.package_type || shipment.packageType;
        const weightUnit = shipment.weight_unit || shipment.weightUnit;
        const dimensionUnit = shipment.dimension_unit || shipment.dimensionUnit;
        const descriptionContents = shipment.description_contents || shipment.descriptionContents;
        const adminNotes = shipment.admin_notes || shipment.adminNotes;
        const shipperName = shipment.shipper_name || shipment.shipperName;
        const shipperAddress = shipment.shipper_address || shipment.shipperAddress;
        const shipperEmail = shipment.shipper_email || shipment.shipperEmail;
        const shipperPhone = shipment.shipper_phone || shipment.shipperPhone;
        const recipientName = shipment.recipient_name || shipment.recipientName;
        const recipientAddress = shipment.recipient_address || shipment.recipientAddress;
        const recipientEmail = shipment.recipient_email || shipment.recipientEmail;
        const recipientPhone = shipment.recipient_phone || shipment.recipientPhone;
        const estimatedDeliveryDate = shipment.estimated_delivery_date || shipment.estimatedDeliveryDate;
        const lastUpdated = shipment.last_updated || shipment.lastUpdated;
        const createdAt = shipment.created_at || shipment.createdAt;
        
        // --- FIXED: Handle coordinates correctly ---
        const currentLocationCoords = shipment.current_location_coords || shipment.currentLocationCoords;
        const originCoords = shipment.origin_coords || shipment.originCoords;
        const destinationCoords = shipment.destination_coords || shipment.destinationCoords;

        // --- Timeline Generation (Enhanced) ---
        let historyEvents = shipment.location_history && shipment.location_history.length > 0
            ? [...shipment.location_history].reverse().map(item => ({ // Reverse for most recent first
                date: formatDisplayDateTimeLocal(item.timestamp),
                description: item.description,
                icon: 'fas fa-map-marker-alt',
                isLocation: true // Custom flag for location history
            }))
            : [];
        
        if (shipment.status === 'Delivered' && historyEvents.length > 0) {
            const isDeliveredLogged = historyEvents.some(e => e.description.includes('delivered'));
            if (!isDeliveredLogged) {
                historyEvents.unshift({
                    date: formatDisplayDateTimeLocal(lastUpdated),
                    description: 'Package successfully delivered to recipient',
                    icon: 'fas fa-check-double',
                    isLocation: false
                });
            }
        }
        
        if (historyEvents.length === 0 && createdAt) {
            let simpleSteps = [];
            simpleSteps.push({
                date: formatDisplayDateTimeLocal(createdAt),
                description: 'Shipment created and processing started',
                icon: 'fas fa-box',
                isLocation: false
            });
            if (shipment.status && shipment.status !== 'Pending') {
                simpleSteps.push({
                    date: formatDisplayDateTimeLocal(lastUpdated),
                    description: `Status updated to: ${getValue(shipment.status)}`,
                    icon: statusIcon,
                    isLocation: false
                });
            }
            historyEvents = simpleSteps;
        }

        // Build timeline HTML
        let trackingTimelineHtml = '';
        historyEvents.forEach((step, index) => {
            const isCurrent = (index === 0 && shipment.status !== 'Delivered'); // Most recent step is index 0
            const isCompleted = !isCurrent;

            trackingTimelineHtml += `
                <div class="timeline-item ${isCompleted ? 'completed' : ''} ${isCurrent ? 'current' : ''}">
                    <div class="timeline-icon"><i class="${step.icon}"></i></div>
                    <div class="timeline-content">
                        <span class="timeline-date">${step.date}</span>
                        <p>${step.description}</p>
                    </div>
                </div>
            `;
        });

        // --- Build the enhanced results HTML ---
        const resultsHTML = `
            <div class="tracking-results-card">
                <div class="timezone-note">
                    <i class="fas fa-clock"></i>
                    All times displayed in your local timezone (${userTimezone})
                </div>

                <div class="card-header">
                    <div class="tracking-header">
                        <div class="tracking-number">
                            <i class="fas fa-barcode"></i>
                            <h2>Tracking #${getValue(trackingId)}</h2>
                        </div>
                        <div class="status-display ${statusClass}" style="--status-color: ${statusColor}">
                            <i class="fas ${statusIcon}"></i>
                            <span>${getValue(shipment.status, 'Processing')}</span>
                        </div>
                    </div>
                </div>

                <div class="quick-status-overview">
                    <div class="status-item">
                        <i class="fas fa-map-marker-alt"></i>
                        <div>
                            <span class="label">Current Location</span>
                            <span class="value">${getValue(currentLocation, 'In transit')}</span>
                        </div>
                    </div>
                    <div class="status-item">
                        <i class="fas fa-clock"></i>
                        <div>
                            <span class="label">Last Update</span>
                            <span class="value">${formatDisplayDateTimeLocal(lastUpdated)}</span>
                        </div>
                    </div>
                    <div class="status-item">
                        <i class="fas fa-calendar-check"></i>
                        <div>
                            <span class="label">Est. Delivery</span>
                            <span class="value">${formatDisplayDateLocal(estimatedDeliveryDate)}</span>
                        </div>
                    </div>
                </div>

                <div class="card-body">
                    <div class="detail-section map-section-container">
                        <h3><i class="fas fa-map-marked-alt"></i> Shipment Route</h3>
                        <div id="map" class="tracking-map"></div>
                    </div>

                    <div class="detail-section">
                        <h3><i class="fas fa-history"></i> Tracking History</h3>
                        <div class="tracking-timeline">
                            ${trackingTimelineHtml || '<p class="no-timeline">No tracking history available yet.</p>'}
                        </div>
                    </div>

                    <div class="detail-section">
                        <h3><i class="fas fa-box-open"></i> Package Details</h3>
                        <div class="detail-grid">
                            <div class="detail-item">
                                <span class="label">Origin</span>
                                <span class="value">${getValue(originLocation)}</span>
                            </div>
                            <div class="detail-item">
                                <span class="label">Destination</span>
                                <span class="value">${getValue(destinationLocation)}</span>
                            </div>
                            <div class="detail-item">
                                <span class="label">Package Type</span>
                                <span class="value">${getValue(packageType)}</span>
                            </div>
                            <div class="detail-item">
                                <span class="label">Weight</span>
                                <span class="value">${shipment.weight ? `${getValue(shipment.weight)} ${getValue(weightUnit, 'kg')}` : 'Not provided'}</span>
                            </div>
                            <div class="detail-item">
                                <span class="label">Dimensions</span>
                                <span class="value">${shipment.dimensions_l && shipment.dimensions_w && shipment.dimensions_h ? 
                                    `${getValue(shipment.dimensions_l)}×${getValue(shipment.dimensions_w)}×${getValue(shipment.dimensions_h)} ${getValue(dimensionUnit, 'cm')}` : 
                                    'Not provided'}</span>
                            </div>
                            <div class="detail-item">
                                <span class="label">Contents</span>
                                <span class="value">${getValue(descriptionContents)}</span>
                            </div>
                        </div>
                    </div>

                    ${adminNotes ? `
                    <div class="detail-section">
                        <h3><i class="fas fa-sticky-note"></i> Special Notes (Admin)</h3>
                        <div class="notes-content">
                            <p>${getValue(adminNotes)}</p>
                        </div>
                    </div>
                    ` : ''}

                    <div class="contact-section">
                        <div class="contact-card">
                            <h4><i class="fas fa-user-tag"></i> Shipper</h4>
                            <div class="contact-details">
                                <p>Name: ${getValue(shipperName)}</p>
                                <p>Address: ${getValue(shipperAddress)}</p>
                                <p>Email: ${getValue(shipperEmail)}</p>
                                <p>Phone: ${getValue(shipperPhone)}</p>
                            </div>
                        </div>
                        
                        <div class="contact-card">
                            <h4><i class="fas fa-user"></i> Recipient</h4>
                            <div class="contact-details">
                                <p>Name: ${getValue(recipientName)}</p>
                                <p>Address: ${getValue(recipientAddress)}</p>
                                <p>Email: ${getValue(recipientEmail)}</p>
                                <p>Phone: ${getValue(recipientPhone)}</p>
                            </div>
                        </div>
                    </div>

                    <div class="support-section">
                        <h3><i class="fas fa-headset"></i> Need Help?</h3>
                        <p>If you have questions about your shipment, contact our support team:</p>
                        <div class="support-actions">
                            <a href="mailto:support@bluepeak.com" class="btn support-btn">
                                <i class="fas fa-envelope"></i> Email Support
                            </a>
                            <a href="tel:+1234567890" class="btn support-btn">
                                <i class="fas fa-phone"></i> Call Support
                            </a>
                        </div>
                    </div>
                </div>
            </div>
        `;

        trackingResultsDiv.innerHTML = resultsHTML;

        // --- NEXT-LEVEL MAP INTEGRATION ---
        if (currentLeafletMapInstance) {
            currentLeafletMapInstance.remove();
            currentLeafletMapInstance = null;
        }

        const mapDiv = document.getElementById('map');
        if (mapDiv) {
            mapDiv.innerHTML = ''; // Clear any previous content

            // Determine points for the map
            const hasOrigin = originCoords && originCoords.lat && originCoords.lng;
            const hasDestination = destinationCoords && destinationCoords.lat && destinationCoords.lng;
            const hasCurrent = currentLocationCoords && currentLocationCoords.lat && currentLocationCoords.lng;

            if (hasOrigin || hasDestination || hasCurrent) {
                try {
                    // Initialize map and set a default view (will be overridden by fitBounds)
                    currentLeafletMapInstance = L.map('map').setView([20, 0], 2);

                    // ⭐ NEXT-LEVEL MAP STYLE: Mapbox Dark V11
                    // Requires MAPBOX_ACCESS_TOKEN to be set above
                    if (MAPBOX_ACCESS_TOKEN && MAPBOX_ACCESS_TOKEN !== 'YOUR_MAPBOX_ACCESS_TOKEN_HERE') {
                        L.tileLayer(`https://api.mapbox.com/styles/v1/mapbox/dark-v11/tiles/{z}/{x}/{y}?access_token=${MAPBOX_ACCESS_TOKEN}`, {
                            attribution: 'Map data &copy; <a href="https://www.mapbox.com/">Mapbox</a> contributors',
                            maxZoom: 18,
                            id: 'mapbox/dark-v11',
                            tileSize: 512,
                            zoomOffset: -1,
                            detectRetina: true
                        }).addTo(currentLeafletMapInstance);
                    } else {
                        // Fallback to a cleaner OpenStreetMap tile if Mapbox is not configured
                        L.tileLayer('https://cartodb-basemaps-{s}.global.ssl.fastly.net/dark_all/{z}/{x}/{y}.png', {
                             attribution: 'Map data &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, Tiles &copy; <a href="https://carto.com/attributions">CartoDB</a>',
                             subdomains: 'abcd',
                             maxZoom: 19
                        }).addTo(currentLeafletMapInstance);
                    }


                    let markers = [];
                    let routePoints = [];

                    // --- Custom Marker Icons with Pulse Effect ---
                    const createIcon = (iconName, color, label, isCurrent = false) => L.divIcon({
                        className: `custom-map-marker ${label.toLowerCase().replace(' ', '-')} ${isCurrent ? 'current-location-marker' : ''}`,
                        html: `
                            <div style="background-color: ${color}; border-color: ${color};" class="marker-pin">
                                <i class="fas ${iconName}"></i>
                            </div>
                            <div class="marker-label">${label}</div>
                            ${isCurrent ? '<div class="pulse-ring" style="border-color: ' + color + ';"></div>' : ''}
                        `,
                        iconSize: [30, 30],
                        iconAnchor: [15, 30], 
                        popupAnchor: [0, -25]
                    });

                    // 1. Origin Marker
                    if (hasOrigin) {
                        const originLatLng = [parseFloat(originCoords.lat), parseFloat(originCoords.lng)];
                        const originIcon = createIcon('fa-warehouse', '#6c757d', 'Origin');
                        markers.push(L.marker(originLatLng, { icon: originIcon }).bindPopup(`<strong>🏡 Origin:</strong> ${getValue(originLocation)}`));
                        routePoints.push(originLatLng);
                    }

                    // 2. Current Location Marker
                    if (hasCurrent) {
                        const currentLatLng = [parseFloat(currentLocationCoords.lat), parseFloat(currentLocationCoords.lng)];
                        // Use a truck for in-transit, or a box if pending/delivered
                        const currentMarkerIconName = shipment.status === 'In Transit' || shipment.status === 'Out for Delivery' ? 'fa-truck-moving' : statusIcon;
                        const currentIcon = createIcon(currentMarkerIconName, statusColor, 'Current Location', true);
                        markers.push(L.marker(currentLatLng, { icon: currentIcon }).bindPopup(`
                            <strong>📦 Current Location</strong><br>
                            ${getValue(currentLocation)}<br>
                            <small>Status: ${getValue(shipment.status)}</small>
                        `).openPopup());
                        routePoints.push(currentLatLng);
                    } else if (hasOrigin) {
                        // If no current, start the route at origin
                        routePoints.push([parseFloat(originCoords.lat), parseFloat(originCoords.lng)]);
                    }

                    // 3. Destination Marker
                    if (hasDestination) {
                        const destLatLng = [parseFloat(destinationCoords.lat), parseFloat(destinationCoords.lng)];
                        const destIcon = createIcon('fa-home', '#28a745', 'Destination');
                        markers.push(L.marker(destLatLng, { icon: destIcon }).bindPopup(`<strong>🎯 Destination:</strong> ${getValue(destinationLocation)}`));
                        routePoints.push(destLatLng);
                    }


                    // --- Draw Route Line ---
                    if (routePoints.length >= 2) {
                        let polylineCoords = [];
                        
                        // Always plot Origin -> Current Location (if available)
                        if (hasOrigin && hasCurrent) {
                            // Line from Origin to Current (completed route segment)
                            L.polyline([
                                [parseFloat(originCoords.lat), parseFloat(originCoords.lng)],
                                [parseFloat(currentLocationCoords.lat), parseFloat(currentLocationCoords.lng)]
                            ], {
                                color: statusColor, // Use the status color for the completed part
                                weight: 5,
                                opacity: 0.9,
                                lineCap: 'round'
                            }).addTo(currentLeafletMapInstance);

                            // Dashed line from Current to Destination (projected route segment)
                            if (hasDestination) {
                                L.polyline([
                                    [parseFloat(currentLocationCoords.lat), parseFloat(currentLocationCoords.lng)],
                                    [parseFloat(destinationCoords.lat), parseFloat(destinationCoords.lng)]
                                ], {
                                    color: statusColor,
                                    weight: 5,
                                    opacity: 0.5,
                                    dashArray: '10, 10' // Dashed line for remaining route
                                }).addTo(currentLeafletMapInstance);
                            }
                        } else if (hasOrigin && hasDestination) {
                            // Only Origin -> Destination (if package hasn't moved yet)
                             L.polyline([
                                 [parseFloat(originCoords.lat), parseFloat(originCoords.lng)],
                                 [parseFloat(destinationCoords.lat), parseFloat(destinationCoords.lng)]
                             ], {
                                 color: '#007bff', 
                                 weight: 5,
                                 opacity: 0.5,
                                 dashArray: '10, 10'
                             }).addTo(currentLeafletMapInstance);
                        }
                    }
                    
                    // Add all markers to the map
                    markers.forEach(marker => marker.addTo(currentLeafletMapInstance));

                    // Fit the map view to contain all markers
                    if (markers.length > 0) {
                        const group = new L.featureGroup(markers);
                        // Add some padding to ensure markers aren't right on the edge
                        currentLeafletMapInstance.fitBounds(group.getBounds().pad(0.2)); 
                    } else {
                        // If only one point (Origin or Destination) exists, set a reasonable zoom
                        let primaryPoint = hasOrigin ? originCoords : (hasDestination ? destinationCoords : null);
                        if (primaryPoint) {
                            currentLeafletMapInstance.setView([parseFloat(primaryPoint.lat), parseFloat(primaryPoint.lng)], 6);
                        }
                    }

                    // ⭐ CRITICAL FIX FOR MOBILE/CONTAINER SIZING:
                    // Force Leaflet to recalculate the map dimensions after the results HTML is rendered.
                    setTimeout(() => {
                        if (currentLeafletMapInstance) {
                            currentLeafletMapInstance.invalidateSize();
                        }
                    }, 50);

                } catch (error) {
                    console.error('Map initialization failed:', error);
                    showFallbackMap(originLocation, destinationLocation);
                }
            } else {
                // No coordinates at all (neither origin, current, nor destination)
                showFallbackMap(originLocation, destinationLocation);
            }
        }

        function showFallbackMap(originLocation, destinationLocation) {
            const mapDiv = document.getElementById('map');
            if (mapDiv) {
                mapDiv.innerHTML = `
                    <div class="no-map-data">
                        <i class="fas fa-map-marker-alt-slash"></i>
                        <h4>Location Tracking Pending</h4>
                        <p>Live route will appear here once the package is scanned and in transit.</p>
                        ${originLocation ? `<p class="origin-note">Origin: ${getValue(originLocation)}</p>` : ''}
                        ${destinationLocation ? `<p class="destination-note">Destination: ${getValue(destinationLocation)}</p>` : ''}
                    </div>
                `;
            }
        }
    }
});