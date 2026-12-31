# Subtervium

Onshore petroleum and subsurface resources experiments in Chinese, English, Japanese and French.

[中文](https://lunxu520-pixel.github.io/subtervium/) · [English](https://lunxu520-pixel.github.io/subtervium/en/) · [日本語](https://lunxu520-pixel.github.io/subtervium/ja/) · [Français](https://lunxu520-pixel.github.io/subtervium/fr/)

## Research workbenches

- [Cross-well forecasting](https://lunxu520-pixel.github.io/subtervium/en/ridge-crosswell.html) uses 4,451 usable annual gas records from [Ripley, Lakeshore](https://data.ny.gov/d/mxea-iw3u), 2001–2024. Leave each target out of the donor library and evaluate only reported future years.
- [3D network](https://lunxu520-pixel.github.io/subtervium/en/ridge-network.html), [two-phase inversion](https://lunxu520-pixel.github.io/subtervium/en/ridge-twophase.html), [2D PINN](https://lunxu520-pixel.github.io/subtervium/en/ridge-planar.html) and [induced seismicity](https://lunxu520-pixel.github.io/subtervium/en/ridge-seismic.html) are synthetic studies with downloadable model records. No operational or seismic forecasts.
- [Multiwell inversion](https://lunxu520-pixel.github.io/subtervium/en/terra-wells.html) uses 192 [public annual reports](https://data.ny.gov/d/mxea-iw3u) from eight Lakeshore gas wells, Ripley, Medina formation, 2001–2024. [Terms](https://data.ny.gov/d/77gx-ii52). Independent analysis.
- [Voronoi fracture flow](https://lunxu520-pixel.github.io/subtervium/en/terra-mesh.html), [pressure inversion](https://lunxu520-pixel.github.io/subtervium/en/terra-physics.html) and [gas–water transfer](https://lunxu520-pixel.github.io/subtervium/en/terra-partition.html) use synthetic inputs. All four studies include English drafts and downloadable offline replay packages.
- [Onshore gas inversion](https://lunxu520-pixel.github.io/subtervium/en/core-gas.html) fits Saltfleetby monthly dry gas, 2000–2025. UKCS hydrocarbon field production reports PPRS points (WGS84) © NSTA. Contains information provided by the North Sea Transition Authority and/or other third parties. [Data](https://open-data-ukcs-transition.hub.arcgis.com/datasets/dd38204275a04618ab7ddd00f87224e3_0) · [Non-commercial use](https://www.nstauthority.co.uk/media/u51lhvio/nsta-user-agreeement-june-2023.pdf).
- [Neural facies classification](https://lunxu520-pixel.github.io/subtervium/en/core-neural.html) uses separate training, validation and test wells from the Kansas log subset.
- [Fractured waterflood](https://lunxu520-pixel.github.io/subtervium/en/core-flood.html), [reactive hydrogen transport](https://lunxu520-pixel.github.io/subtervium/en/core-reactive.html) and [dual-fracture geothermal THM](https://lunxu520-pixel.github.io/subtervium/en/core-thermal.html) are synthetic research exercises.

- [Coupled 3D flow](https://lunxu520-pixel.github.io/subtervium/en/deep-coupled.html), [gas history matching](https://lunxu520-pixel.github.io/subtervium/en/deep-gasfit.html), [hydrogen cycles](https://lunxu520-pixel.github.io/subtervium/en/deep-cycles.html) and [fault slip tendency](https://lunxu520-pixel.github.io/subtervium/en/deep-slip.html) use synthetic defaults. The history page also fits a local cumulative production CSV. Slip tendency is an educational stress diagnostic and cannot forecast earthquakes.
- [Well log classification](https://lunxu520-pixel.github.io/subtervium/en/deep-logs.html) trains on six wells and tests the seventh using the existing Kansas [Hall 2016 tutorial subset](https://github.com/seg/tutorials-2016/tree/master/1610_Facies_classification), excluding Recruit F9.
- [Fracture network](https://lunxu520-pixel.github.io/subtervium/en/strata-dfn.html), [dual-porosity shale](https://lunxu520-pixel.github.io/subtervium/en/strata-multiscale.html), [hydrogen transport](https://lunxu520-pixel.github.io/subtervium/en/strata-mixture.html) and [geothermal THM](https://lunxu520-pixel.github.io/subtervium/en/strata-thm.html) are synthetic numerical studies.
- [Field inversion](https://lunxu520-pixel.github.io/subtervium/en/strata-field.html) uses annual oil production and well counts from [El Dorado](https://chasm.kgs.ku.edu/ords/oil.ogf4.IDProdQuery?FieldNumber=1000146901) and [Bemis-Shutts](https://chasm.kgs.ku.edu/ords/oil.ogf4.IDProdQuery?FieldNumber=1000147775), 1996–2025, source through August 2026. The [snapshot](strata/fields.csv) excludes the partial 2026 year. Predictions are model results.
- [Onshore resources lab](https://lunxu520-pixel.github.io/subtervium/en/resource-oil.html) compares fracture interference, shut-in, tight and shale gas, hydrogen storage, geothermal heat recovery and seismic inversion. All seven experiments use synthetic inputs and local solvers.
- [Onshore development](https://lunxu520-pixel.github.io/subtervium/en/onshore.html) screens well spacing, breakthrough and production per hectare in a synthetic low-permeability reservoir. Offshore studies remain accessible in the offshore collection.
- [Advanced numerical experiments](https://lunxu520-pixel.github.io/subtervium/en/frontier.html) covers adaptive waterflood transport, 3D saturation PINN, gravity-driven CO₂ and brine flow, and a rolling field study with an English research draft.
- [Validation lab](https://lunxu520-pixel.github.io/subtervium/en/research-bench.html) compares 3D two-phase flow, heterogeneous PINNs, a dissolved tracer pulse and cross-field forecasts against controls.
- [Multi-well history matching](https://lunxu520-pixel.github.io/subtervium/en/ensemble-lab.html) compares production forecasts against a three-month baseline and uses a separate synthetic 3D case to evaluate infill locations under uncertainty.
- [Reservoir studies](https://lunxu520-pixel.github.io/subtervium/en/research-studies.html) covers decline forecasts, oil–water simulation and continuous Bayesian inversion.
- [3D studio](https://lunxu520-pixel.github.io/subtervium/en/studio-3d.html) supports geological modeling and pressure-response experiments.

## Running locally

This repository contains the static site. Serve its root with `python -m http.server 8000 --bind 127.0.0.1` and open http://127.0.0.1:8000/. A separate local Streamlit app is outside this deployment.

## Data and scope

The default forecast experiment uses state-level monthly crude production in thousand barrels for [North Dakota](https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?f=m&n=pet&s=mcrfpnd1), [Colorado](https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?f=m&n=pet&s=mcrfpco1) and [Wyoming](https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?f=m&n=pet&s=mcrfpwy1), 2015–2024. These figures aggregate production across each state.

The Volve teaching extract includes monthly oil, water and on-stream hours for five wells from April 2014 to April 2016. Source: [Equinor Volve](https://www.equinor.com/energy/volve-data-sharing), Equinor and the former Volve licence partners, ExxonMobil, Bayerngas and NPD. [Data extract terms · CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Monthly volumes are converted to calendar-day rates. The three-field history study uses [FactPages monthly production](https://factpages.sodir.no/en/field/tableview/production/saleable/monthly) under NLOD 2.0. Other dataset credits and assumptions appear in the respective labs.

Synthetic scenarios are educational models. Their outputs are unsuitable for operational or safety decisions. This site is an independent project.
