/*
 * This file is part of Pantheon.
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

//! Skadi's immediate-mode 2D components. Application pages retain state and actions.
mod avatars;
mod badges;
mod buttons;
mod charts;
pub mod editor;
mod images;
pub mod layout;
mod popups;
pub mod scroll;
mod surface;
pub mod theme;
pub mod tooltip;
mod typography;
mod values;
pub use values::ValueRange;
mod tabs;
pub use tabs::Tab;
