#!/bin/sh
# Copies the coffee frontend into apps/customer. It has no license file:
# get the author's permission before using it for the restaurant.
set -e
cd "$(dirname "$0")/.."
[ -e apps/customer ] && { echo "apps/customer already exists"; exit 1; }
git clone --depth 1 https://github.com/iayushch/3d-coffee-website-react apps/customer
rm -rf apps/customer/.git
